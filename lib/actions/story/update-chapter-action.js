/**
 * update chapter server action — lib/actions/story/update-chapter-action.js
 *
 * updates an existing chapter and re-encrypts the manuscript.
 */

"use server"

import Chapter from "@/lib/db/models/chapter"
import { encryptStoryContent } from "@/lib/crypto/encryption"
import { chapterSchema } from "@/lib/story/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { calculateReadingMetrics } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

/* extend shared chapter schema with target chapter id */
const updateChapterSchema = chapterSchema.extend({
    chapterId: objectIdSchema,
})

const handleUpdateChapter = createAction({
    allowedRoles: ["writer", "admin"],
    schema: updateChapterSchema,
    revalidationTags: ({ data }) => [
        "stories",
        `chapter-${data.chapterId}`,
    ],
    errorMessage: "failed to update chapter. please try again.",
    handler: async ({ data, session }) => {
        const {
            chapterId,
            title,
            chapterNumber,
            content,
            isFree,
            status,
        } = data

        const chapter = await Chapter.findById(chapterId).populate("story")

        if (!chapter) {
            throw new Error("chapter not found")
        }

        const isAuthor = chapter.story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to update this chapter")
        }

        const parentStoryId = chapter.story._id.toString()

        /* check if chapter number was changed and if it collides */
        if (chapterNumber !== chapter.chapterNumber) {
            const conflict = await Chapter.findOne({
                story: parentStoryId,
                chapterNumber,
                _id: { $ne: chapterId },
            })

            if (conflict) {
                throw new Error(`chapter ${chapterNumber} already exists in this story`, {
                    cause: {
                        chapterNumber: [`chapter ${chapterNumber} already exists in this story`],
                    },
                })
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

        return {
            redirectTo: `/write/stories/${parentStoryId}`,
        }
    },
})

/**
 * updates an existing chapter.
 *
 * @param {Object} input — validated chapter payload including chapterId
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function updateChapterAction(input) {
    return handleUpdateChapter(input)
}
