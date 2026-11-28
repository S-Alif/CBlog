/**
 * update blog server action — lib/actions/blog/update-blog-action.js
 *
 * updates an existing blog post.
 * editing a published blog as a regular writer returns it to pending review.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { blogSchema } from "@/lib/blog/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { calculateReadingMetrics } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

/* extend shared blog schema with target blog id */
const updateBlogSchema = blogSchema.extend({
    blogId: objectIdSchema,
})

const handleUpdateBlog = createAction({
    allowedRoles: ["writer", "admin"],
    schema: updateBlogSchema,
    revalidationTags: ({ data }) => ["blogs", "my-blogs", `blog-${data.blogId}`],
    errorMessage: "failed to update blog. please try again.",
    handler: async ({ data, session }) => {
        const {
            blogId,
            title,
            content,
            excerpt,
            tags,
            metaTitle,
            metaDescription,
            shareImage,
            actionType,
        } = data

        const existingBlog = await Blog.findById(blogId)

        if (!existingBlog) {
            throw new Error("blog post not found")
        }

        const isAuthor = existingBlog.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("you do not have permission to edit this blog")
        }

        const parsedTags = tags
            ? tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean)
            : []

        const { minutes: readingDuration } = calculateReadingMetrics(content)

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

        return {
            redirectTo: "/write/my-blogs",
        }
    },
})

/**
 * updates an existing blog post.
 *
 * @param {Object} input — validated blog payload including blogId
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function updateBlogAction(input) {
    return handleUpdateBlog(input)
}
