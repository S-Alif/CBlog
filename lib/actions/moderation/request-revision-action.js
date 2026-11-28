/**
 * request revision server action — lib/actions/moderation/request-revision-action.js
 *
 * requests revisions on a pending blog post with editorial feedback notes.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { revisionSchema } from "@/lib/moderation/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"

/* extend shared revision schema with target blog id */
const requestRevisionSchema = revisionSchema.extend({
    blogId: objectIdSchema,
})

const handleRequestRevision = createAction({
    allowedRoles: ["editor", "moderator", "admin"],
    schema: requestRevisionSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to request revisions. please try again.",
    handler: async ({ data }) => {
        const { blogId, revisionNote } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        blog.status = "needs_revision"
        blog.revisionNote = revisionNote

        await blog.save()

        return {
            redirectTo: "/admin/moderation",
        }
    },
})

/**
 * requests revisions on a blog post with feedback notes.
 *
 * @param {Object} input — validated payload containing blogId and revisionNote
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function requestRevisionAction(input) {
    return handleRequestRevision(input)
}
