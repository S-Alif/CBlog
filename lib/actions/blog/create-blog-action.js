/**
 * create blog server action — lib/actions/blog/create-blog-action.js
 *
 * creates a new blog article in draft, pending review, or published state.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { blogSchema } from "@/lib/blog/validation"
import { slugifyTitle, calculateReadingMetrics } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

const handleCreateBlog = createAction({
    allowedRoles: ["writer", "admin"],
    schema: blogSchema,
    revalidationTags: ["blogs", "my-blogs"],
    errorMessage: "failed to create blog. please try again.",
    handler: async ({ data, session }) => {
        const {
            title,
            content,
            excerpt,
            tags,
            metaTitle,
            metaDescription,
            shareImage,
            actionType,
        } = data

        const parsedTags = tags
            ? tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean)
            : []

        const uniqueSlug = slugifyTitle(title)
        const { minutes: readingDuration } = calculateReadingMetrics(content)

        /* admins can publish directly while writers go through moderation */
        let blogStatus = "draft"
        let publishedTimestamp = undefined

        if (actionType === "submit") {
            blogStatus = "pending"
        } else if (actionType === "publish" && session.role === "admin") {
            blogStatus = "published"
            publishedTimestamp = new Date()
        }

        await Blog.create({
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

        return {
            redirectTo: "/write/my-blogs",
        }
    },
})

/**
 * creates a new blog article in draft or pending review state.
 *
 * @param {Object} input — validated blog form payload
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function createBlogAction(input) {
    return handleCreateBlog(input)
}
