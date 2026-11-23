/**
 * blog server actions — app/actions/blog-actions.js
 *
 * handles blog creation, updates, and removals.
 * runs server-side with role verification and slug generation.
 */

"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import crypto from "crypto"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import { requireRole } from "@/lib/auth/permissions"
import { blogSchema } from "@/lib/blog/validation"

/**
 * generates a clean url-friendly slug from title.
 *
 * @param {string} text — raw title string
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
 * calculates approximate reading time in minutes.
 *
 * @param {string} htmlContent — raw article html
 * @returns {number} estimated reading time
 */
function calculateReadingTime(htmlContent) {
    const plainText = htmlContent.replace(/<[^>]*>/g, " ")
    const wordCount = plainText.trim().split(/\s+/).filter(Boolean).length
    return Math.max(1, Math.ceil(wordCount / 200))
}

/**
 * creates a new blog article in draft or pending review state.
 *
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} errors or redirects on success
 */
export async function createBlogAction(previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    /* parse form inputs */
    const rawData = {
        title: formData.get("title"),
        content: formData.get("content"),
        excerpt: formData.get("excerpt") || "",
        tags: formData.get("tags") || "",
        metaTitle: formData.get("metaTitle") || "",
        metaDescription: formData.get("metaDescription") || "",
        shareImage: formData.get("shareImage") || "",
        actionType: formData.get("actionType") || "draft",
    }

    const validationResult = blogSchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        content,
        excerpt,
        tags,
        metaTitle,
        metaDescription,
        shareImage,
        actionType,
    } = validationResult.data

    let createdBlogSlug = ""

    try {
        await connectToDatabase()

        /* parse comma separated tags */
        const parsedTags = tags
            ? tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean)
            : []

        /* generate unique slug and reading time */
        const uniqueSlug = slugifyTitle(title)
        const readingDuration = calculateReadingTime(content)

        /* determine initial moderation status */
        let blogStatus = "draft"
        let publishedTimestamp = undefined

        if (actionType === "submit") {
            blogStatus = "pending"
        } else if (actionType === "publish" && session.role === "admin") {
            blogStatus = "published"
            publishedTimestamp = new Date()
        }

        const newBlog = await Blog.create({
            title,
            slug: uniqueSlug,
            content,
            excerpt: excerpt || content.replace(/<[^>]*>/g, " ").slice(0, 150).trim(),
            author: session.userId,
            status: blogStatus,
            tags: parsedTags,
            readTimeMinutes: readingDuration,
            seo: {
                metaTitle: metaTitle || title,
                metaDescription: metaDescription || excerpt,
                shareImage: shareImage || "",
            },
            publishedAt: publishedTimestamp,
        })

        createdBlogSlug = newBlog.slug

        /* revalidate writer dashboard and homepage */
        revalidatePath("/write/my-blogs")
        revalidatePath("/")

    } catch (error) {
        console.error("create blog error:", error)
        return {
            message: "failed to create blog. please try again.",
        }
    }

    redirect("/write/my-blogs")
}

/**
 * updates an existing blog post.
 * editing an already published blog returns it to pending review for moderators.
 *
 * @param {string} blogId — target blog identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form submission payload
 * @returns {Promise<Object>} errors or redirects on success
 */
export async function updateBlogAction(blogId, previousState, formData) {
    const session = await requireRole(["writer", "admin"])

    const rawData = {
        title: formData.get("title"),
        content: formData.get("content"),
        excerpt: formData.get("excerpt") || "",
        tags: formData.get("tags") || "",
        metaTitle: formData.get("metaTitle") || "",
        metaDescription: formData.get("metaDescription") || "",
        shareImage: formData.get("shareImage") || "",
        actionType: formData.get("actionType") || "draft",
    }

    const validationResult = blogSchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        title,
        content,
        excerpt,
        tags,
        metaTitle,
        metaDescription,
        shareImage,
        actionType,
    } = validationResult.data

    try {
        await connectToDatabase()

        const existingBlog = await Blog.findById(blogId)

        if (!existingBlog) {
            return {
                message: "blog post not found",
            }
        }

        /* author ownership verification */
        const isAuthor = existingBlog.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "you do not have permission to edit this blog",
            }
        }

        const parsedTags = tags
            ? tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean)
            : []

        const readingDuration = calculateReadingTime(content)

        /* determine new status */
        let nextStatus = existingBlog.status

        if (actionType === "submit") {
            nextStatus = "pending"
        } else if (actionType === "draft") {
            nextStatus = "draft"
        } else if (actionType === "publish" && isAdmin) {
            nextStatus = "published"
            if (!existingBlog.publishedAt) {
                existingBlog.publishedAt = new Date()
            }
        } else if (existingBlog.status === "published" && !isAdmin) {
            /* published blogs edited by regular writers must go through review again */
            nextStatus = "pending"
        }

        existingBlog.title = title
        existingBlog.content = content
        existingBlog.excerpt = excerpt || content.replace(/<[^>]*>/g, " ").slice(0, 150).trim()
        existingBlog.tags = parsedTags
        existingBlog.readTimeMinutes = readingDuration
        existingBlog.status = nextStatus
        existingBlog.seo = {
            metaTitle: metaTitle || title,
            metaDescription: metaDescription || excerpt,
            shareImage: shareImage || "",
        }

        await existingBlog.save()

        revalidatePath(`/blog/${existingBlog.slug}`)
        revalidatePath("/write/my-blogs")
        revalidatePath("/")

    } catch (error) {
        console.error("update blog error:", error)
        return {
            message: "failed to update blog. please try again.",
        }
    }

    redirect("/write/my-blogs")
}

/**
 * deletes a blog post by id.
 *
 * @param {string} blogId — target blog identifier
 * @returns {Promise<Object>} status result
 */
export async function deleteBlogAction(blogId) {
    const session = await requireRole(["writer", "admin"])

    try {
        await connectToDatabase()

        const blog = await Blog.findById(blogId)

        if (!blog) {
            return {
                message: "blog not found",
            }
        }

        const isAuthor = blog.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            return {
                message: "unauthorized to delete this blog",
            }
        }

        await Blog.findByIdAndDelete(blogId)

        revalidatePath("/write/my-blogs")
        revalidatePath("/")

        return {
            success: true,
        }

    } catch (error) {
        console.error("delete blog error:", error)
        return {
            message: "failed to delete blog",
        }
    }
}
