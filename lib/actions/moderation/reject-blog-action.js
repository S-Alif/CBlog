/**
 * reject blog server action — lib/actions/moderation/reject-blog-action.js
 *
 * rejects a blog submission with a stated reason.
 * restricted to moderators and administrators.
 */

"use server"

import mongoose from "mongoose"
import Blog from "@/lib/db/models/blog"
import { rejectSchema } from "@/lib/moderation/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { notifyAuthorOfBlogModeration } from "@/lib/notification/service"
import { createAction } from "@/lib/actions/create-action"

/* extend shared reject schema with target blog id */
const rejectBlogSchema = rejectSchema.extend({
    blogId: objectIdSchema,
})

/**
 * rejects a blog article submission with a stated reason.
 */
export const rejectBlogAction = createAction({
    requiredPermissions: [PERMISSIONS.MODERATE_BLOG_QUEUE],
    schema: rejectBlogSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to reject article. please try again.",
    handler: async ({ data, session }) => {
        const { blogId, reason } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        const isSelf = blog.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
        if (isSelf && !isAdmin) {
            throw new Error("you cannot moderate your own article")
        }

        const eventId = new mongoose.Types.ObjectId().toString()

        blog.status = "rejected"
        blog.revisionNote = reason

        await blog.save()

        try {
            await notifyAuthorOfBlogModeration({
                blog,
                outcome: "rejected",
                note: reason,
                actorId: session.userId,
                eventId,
            })
        } catch (notifyError) {
            console.error("notification dispatch failed:", notifyError)
        }

        return {
            redirectTo: ROUTES.ADMIN_MODERATION,
        }
    },
})
