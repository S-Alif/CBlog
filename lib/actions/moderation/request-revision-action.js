/**
 * request revision server action — lib/actions/moderation/request-revision-action.js
 *
 * requests revisions on a pending blog post with editorial feedback notes.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { revisionSchema } from "@/lib/moderation/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { createAction } from "@/lib/actions/create-action"

/* extend shared revision schema with target blog id */
const requestRevisionSchema = revisionSchema.extend({
    blogId: objectIdSchema,
})

/**
 * requests revisions on a blog post with feedback notes.
 */
export const requestRevisionAction = createAction({
    requiredPermissions: [PERMISSIONS.SUGGEST_BLOG_EDIT],
    schema: requestRevisionSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to request revisions. please try again.",
    handler: async ({ data, session }) => {
        const { blogId, revisionNote } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        const isSelf = blog.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
        if (isSelf && !isAdmin) {
            throw new Error("you cannot moderate your own article")
        }

        blog.status = "needs_revision"
        blog.revisionNote = revisionNote

        await blog.save()

        return {
            redirectTo: ROUTES.ADMIN_MODERATION,
        }
    },
})
