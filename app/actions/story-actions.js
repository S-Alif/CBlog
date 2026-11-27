/**
 * story server actions — app/actions/story-actions.js
 *
 * handles story and chapter authoring, updating, and deletion.
 * automatically encrypts chapter manuscripts using aes-256-gcm before saving to mongodb.
 */

"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import crypto from "crypto"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { requireRole } from "@/lib/auth/permissions"
import { encryptStoryContent } from "@/lib/crypto/encryption"
import { storySchema, chapterSchema } from "@/lib/story/validation"
import { checkFreePreviewQuota } from "@/lib/story/pricing"

/**
 * generates a clean url-friendly slug from title.
 *
 * @param {string} text — raw title
 * @returns {string} url slug
 */
function slugifyTitle(text) {
    const baseSlug = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "")
        .slice(0, 80)

    const randomSuffix = crypto.randomBytes(3).toString("hex")
    return `${baseSlug}-${randomSuffix}`
}

/**
 * calculates approximate reading time in minutes and word count.
 *
 * @param {string} htmlContent — raw html string
 * @returns {{ words: number, minutes: number }} word metrics
 */
function calculateReadingMetrics(htmlContent) {
    const plainText = htmlContent.replace(/<[^>]*>/g, " ")
    const words = plainText.trim().split(/\s+/).filter(Boolean).length
    const minutes = Math.max(1, Math.ceil(words / 200))
    return {
        words,
        minutes,
    }
}

/**
 * creates a new serialized story.
 *
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} error state or redirects to story management
 */
export async function createStoryAction(previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const rawData = {
        title: formData.get("title"),
        synopsis: formData.get("synopsis"),
        genres: formData.get("genres") || "",
        isFreePreview: formData.get("isFreePreview") === "on",
        metaTitle: formData.get("metaTitle") || "",
        metaDescription: formData.get("metaDescription") || "",
        shareImage: formData.get("shareImage") || "",
        status: formData.get("status") || "draft",
    }

    const validationResult = storySchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        synopsis,
        genres,
        isFreePreview,
        metaTitle,
        metaDescription,
        shareImage,
        status,
    } = validationResult.data

    let createdStoryId = ""

    try {
        await connectToDatabase()

        /* enforce quota: max 2 free preview stories per author */
        if (isFreePreview) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
            })

            if (freePreviewCount >= 2) {
                return {
                    errors: {
                        isFreePreview: ["you can set a maximum of 2 stories as free preview"],
                    },
                }
            }
        }

        const parsedGenres = genres
            ? genres.split(",").map((g) => g.trim().toLowerCase()).filter(Boolean)
            : []

        const uniqueSlug = slugifyTitle(title)

        const newStory = await Story.create({
            title,
            slug: uniqueSlug,
            synopsis,
            author: session.userId,
            status,
            genres: parsedGenres,
            isFreePreview,
            seo: {
                metaTitle: metaTitle || title,
                metaDescription: metaDescription || synopsis.slice(0, 150),
                shareImage: shareImage || "",
            },
            publishedAt: status === "published" ? new Date() : undefined,
        })

        createdStoryId = newStory._id.toString()

        revalidatePath("/write/my-stories")
        revalidatePath("/")

    } catch (error) {
        console.error("create story error:", error)
        return {
            message: "failed to create story. please try again.",
        }
    }

    redirect(`/write/stories/${createdStoryId}`)
}

/**
 * updates an existing story details and seo metadata.
 *
 * @param {string} storyId — target story identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} error state or redirects
 */
export async function updateStoryAction(storyId, previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const rawData = {
        title: formData.get("title"),
        synopsis: formData.get("synopsis"),
        genres: formData.get("genres") || "",
        isFreePreview: formData.get("isFreePreview") === "on",
        metaTitle: formData.get("metaTitle") || "",
        metaDescription: formData.get("metaDescription") || "",
        shareImage: formData.get("shareImage") || "",
        status: formData.get("status") || "draft",
    }

    const validationResult = storySchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        synopsis,
        genres,
        isFreePreview,
        metaTitle,
        metaDescription,
        shareImage,
        status,
    } = validationResult.data

    try {
        await connectToDatabase()

        const story = await Story.findById(storyId)

        if (!story) {
            return {
                message: "story not found",
            }
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to edit this story",
            }
        }

        /* verify free preview quota if toggling on */
        if (isFreePreview && !story.isFreePreview) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
                _id: { $ne: storyId },
            })

            if (freePreviewCount >= 2) {
                return {
                    errors: {
                        isFreePreview: ["you can set a maximum of 2 stories as free preview"],
                    },
                }
            }
        }

        const parsedGenres = genres
            ? genres.split(",").map((g) => g.trim().toLowerCase()).filter(Boolean)
            : []

        story.title = title
        story.synopsis = synopsis
        story.genres = parsedGenres
        story.isFreePreview = isFreePreview
        story.status = status
        story.seo = {
            metaTitle: metaTitle || title,
            metaDescription: metaDescription || synopsis.slice(0, 150),
            shareImage: shareImage || "",
        }

        if (status === "published" && !story.publishedAt) {
            story.publishedAt = new Date()
        }

        await story.save()

        revalidatePath(`/story/${story.slug}`)
        revalidatePath(`/write/stories/${storyId}`)
        revalidatePath("/write/my-stories")
        revalidatePath("/")

    } catch (error) {
        console.error("update story error:", error)
        return {
            message: "failed to update story. please try again.",
        }
    }

    redirect(`/write/stories/${storyId}`)
}

/**
 * removes a story and all attached chapters.
 *
 * @param {string} storyId — target story identifier
 * @returns {Promise<Object>} status result
 */
export async function deleteStoryAction(storyId) {
    const session = await requireRole(["writer", "admin"])

    try {
        await connectToDatabase()

        const story = await Story.findById(storyId)

        if (!story) {
            return {
                message: "story not found",
            }
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to delete this story",
            }
        }

        /* delete all chapters and the story itself */
        await Chapter.deleteMany({ story: storyId })
        await Story.findByIdAndDelete(storyId)

        revalidatePath("/write/my-stories")
        revalidatePath("/")

        return {
            success: true,
        }

    } catch (error) {
        console.error("delete story error:", error)
        return {
            message: "failed to delete story",
        }
    }
}

/**
 * adds a new serialized chapter to a story.
 * encrypts content with aes-256-gcm before writing to db.
 *
 * @param {string} storyId — parent story identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} error state or redirects
 */
export async function createChapterAction(storyId, previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const rawData = {
        title: formData.get("title"),
        chapterNumber: Number(formData.get("chapterNumber")),
        content: formData.get("content"),
        isFree: formData.get("isFree") === "on",
        status: formData.get("status") || "published",
    }

    const validationResult = chapterSchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        chapterNumber,
        content,
        isFree,
        status,
    } = validationResult.data

    try {
        await connectToDatabase()

        const story = await Story.findById(storyId)

        if (!story) {
            return {
                message: "story not found",
            }
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to add chapters to this story",
            }
        }

        /* check for conflicting chapter number */
        const existingChapter = await Chapter.findOne({
            story: storyId,
            chapterNumber,
        })

        if (existingChapter) {
            return {
                errors: {
                    chapterNumber: [`chapter ${chapterNumber} already exists in this story`],
                },
            }
        }

        /* calculate word count and read time */
        const { words, minutes } = calculateReadingMetrics(content)

        /* encrypt manuscript at rest */
        const { cipherText, iv, authTag } = encryptStoryContent(content)

        /* chapter 1 is free if the parent story is a free preview story */
        const isChapterFree = isFree || (story.isFreePreview && chapterNumber === 1)

        await Chapter.create({
            story: storyId,
            chapterNumber,
            title,
            content: cipherText,
            iv,
            authTag,
            wordCount: words,
            readTimeMinutes: minutes,
            isFree: isChapterFree,
            status,
        })

        /* increment chapter count on parent story */
        await Story.findByIdAndUpdate(storyId, {
            $inc: { chaptersCount: 1 },
        })

        revalidatePath(`/story/${story.slug}`)
        revalidatePath(`/write/stories/${storyId}`)

    } catch (error) {
        console.error("create chapter error:", error)
        return {
            message: "failed to create chapter. please try again.",
        }
    }

    redirect(`/write/stories/${storyId}`)
}

/**
 * updates an existing chapter.
 * re-encrypts the updated manuscript.
 *
 * @param {string} chapterId — target chapter identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} error state or redirects
 */
export async function updateChapterAction(chapterId, previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const rawData = {
        title: formData.get("title"),
        chapterNumber: Number(formData.get("chapterNumber")),
        content: formData.get("content"),
        isFree: formData.get("isFree") === "on",
        status: formData.get("status") || "published",
    }

    const validationResult = chapterSchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        chapterNumber,
        content,
        isFree,
        status,
    } = validationResult.data

    let parentStoryId = ""

    try {
        await connectToDatabase()

        const chapter = await Chapter.findById(chapterId).populate("story")

        if (!chapter) {
            return {
                message: "chapter not found",
            }
        }

        const isAuthor = chapter.story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to update this chapter",
            }
        }

        parentStoryId = chapter.story._id.toString()

        /* check if chapter number was changed and if it collides */
        if (chapterNumber !== chapter.chapterNumber) {
            const conflict = await Chapter.findOne({
                story: parentStoryId,
                chapterNumber,
                _id: { $ne: chapterId },
            })

            if (conflict) {
                return {
                    errors: {
                        chapterNumber: [`chapter ${chapterNumber} already exists in this story`],
                    },
                }
            }
        }

        const { words, minutes } = calculateReadingMetrics(content)
        const { cipherText, iv, authTag } = encryptStoryContent(content)

        chapter.title = title
        chapter.chapterNumber = chapterNumber
        chapter.content = cipherText
        chapter.iv = iv
        chapter.authTag = authTag
        chapter.wordCount = words
        chapter.readTimeMinutes = minutes
        chapter.isFree = isFree || (chapter.story.isFreePreview && chapterNumber === 1)
        chapter.status = status

        await chapter.save()

        revalidatePath(`/story/${chapter.story.slug}`)
        revalidatePath(`/story/${chapter.story.slug}/chapter/${chapterNumber}`)
        revalidatePath(`/write/stories/${parentStoryId}`)

    } catch (error) {
        console.error("update chapter error:", error)
        return {
            message: "failed to update chapter. please try again.",
        }
    }

    redirect(`/write/stories/${parentStoryId}`)
}

/**
 * deletes a chapter by id and decrements the parent story chapter count.
 *
 * @param {string} chapterId — target chapter identifier
 * @returns {Promise<Object>} status result
 */
export async function deleteChapterAction(chapterId) {
    const session = await requireRole(["writer", "admin"])

    try {
        await connectToDatabase()

        const chapter = await Chapter.findById(chapterId).populate("story")

        if (!chapter) {
            return {
                message: "chapter not found",
            }
        }

        const isAuthor = chapter.story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to delete this chapter",
            }
        }

        const parentStoryId = chapter.story._id.toString()
        const parentSlug = chapter.story.slug

        await Chapter.findByIdAndDelete(chapterId)
        await Story.findByIdAndUpdate(parentStoryId, {
            $inc: { chaptersCount: -1 },
        })

        revalidatePath(`/story/${parentSlug}`)
        revalidatePath(`/write/stories/${parentStoryId}`)

        return {
            success: true,
        }

    } catch (error) {
        console.error("delete chapter error:", error)
        return {
            message: "failed to delete chapter",
        }
    }
}

/**
 * updates story pricing, free preview status, and applies chapter price updates.
 *
 * @param {string} storyId — target story identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} status result
 */
export async function updateStoryPricingAction(storyId, previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const isFreePreview = formData.get("isFreePreview") === "on"
    const defaultChapterPrice = Math.max(0, Number(formData.get("defaultChapterPrice")) || 0.50)
    const discountPercent = Math.min(100, Math.max(0, Number(formData.get("discountPercent")) || 15))
    const applyToAllChapters = formData.get("applyToAllChapters") === "on"

    try {
        await connectToDatabase()

        const story = await Story.findById(storyId)

        if (!story) {
            return {
                message: "story not found",
            }
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to configure pricing for this story",
            }
        }

        /* enforce free preview quota */
        if (isFreePreview && !story.isFreePreview) {
            const quota = await checkFreePreviewQuota(session.userId, storyId)
            if (!quota.canSetFreePreview) {
                return {
                    errors: {
                        isFreePreview: ["you have already used your 2 free preview story slots"],
                    },
                }
            }
        }

        /* optionally update all chapter prices */
        if (applyToAllChapters) {
            await Chapter.updateMany(
                {
                    story: storyId,
                    chapterNumber: { $gt: 1 },
                },
                {
                    $set: { price: defaultChapterPrice },
                }
            )
        }

        story.isFreePreview = isFreePreview
        story.discountPercent = discountPercent
        await story.save()

        revalidatePath(`/story/${story.slug}`)
        revalidatePath(`/write/stories/${storyId}`)

        return {
            success: true,
            message: "pricing and access settings updated successfully",
        }

    } catch (error) {
        console.error("update story pricing error:", error)
        return {
            message: "failed to update story pricing. please try again.",
        }
    }
}
