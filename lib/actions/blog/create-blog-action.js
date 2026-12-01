/**
 * create blog server action — lib/actions/blog/create-blog-action.js
 *
 * creates a new blog article in draft, pending review, or published state.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { blogSchema } from "@/lib/blog/validation"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { slugifyTitle, calculateReadingMetrics } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

/**
 * creates a new blog article in draft or pending review state.
 */
export const createBlogAction = createAction({
    requiredPermissions: [PERMISSIONS.WRITE_BLOG],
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
        } else if (actionType === "publish" && hasAnyRole(session.roles, [ROLES.ADMIN])) {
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
