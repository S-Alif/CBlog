/**
 * approve blog server action — lib/actions/moderation/approve-blog-action.js
 *
 * approves a pending blog article and publishes it live.
 * restricted to moderators and administrators.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { approveBlogSchema } from "@/lib/moderation/validation"
import { createAction } from "@/lib/actions/create-action"

/**
 * approves a pending blog article and publishes it live.
 */
export const approveBlogAction = createAction({
    allowedRoles: ["moderator", "admin"],
    schema: approveBlogSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "blogs",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to approve article. please try again.",
    handler: async ({ data }) => {
        const { blogId } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        blog.status = "published"
        blog.revisionNote = ""

        /* set initial publication date if first time published */
        if (!blog.publishedAt) {
            blog.publishedAt = new Date()
        }

        await blog.save()

        return {
            redirectTo: "/admin/moderation",
        }
    },
})
