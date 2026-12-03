/**
 * approve blog server action — lib/actions/moderation/approve-blog-action.js
 *
 * approves a pending blog article and publishes it live.
 * restricted to moderators and administrators.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { approveBlogSchema } from "@/lib/moderation/validation"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { createAction } from "@/lib/actions/create-action"

/**
 * approves a pending blog article and publishes it live.
 */
export const approveBlogAction = createAction({
    requiredPermissions: [PERMISSIONS.MODERATE_BLOG_QUEUE],
    schema: approveBlogSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "blogs",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to approve article. please try again.",
    handler: async ({ data, session }) => {
        const { blogId } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        /* prevent writers holding temporary moderator access from self-approving */
        const isSelf = blog.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
        if (isSelf && !isAdmin) {
            throw new Error("you cannot moderate your own article")
        }

        blog.status = "published"
        blog.revisionNote = ""

        /* set initial publication date if first time published */
        if (!blog.publishedAt) {
            blog.publishedAt = new Date()
        }

        await blog.save()

        return {
            redirectTo: ROUTES.ADMIN_MODERATION,
        }
    },
})
