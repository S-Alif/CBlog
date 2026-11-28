/**
 * reject blog server action — lib/actions/moderation/reject-blog-action.js
 *
 * rejects a blog submission with a stated reason.
 * restricted to moderators and administrators.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import { rejectSchema } from "@/lib/moderation/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"

/* extend shared reject schema with target blog id */
const rejectBlogSchema = rejectSchema.extend({
    blogId: objectIdSchema,
})

const handleRejectBlog = createAction({
    allowedRoles: ["moderator", "admin"],
    schema: rejectBlogSchema,
    revalidationTags: ({ data }) => [
        "moderation-queue",
        "my-blogs",
        `blog-${data.blogId}`,
    ],
    errorMessage: "failed to reject article. please try again.",
    handler: async ({ data }) => {
        const { blogId, reason } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("article not found")
        }

        blog.status = "rejected"
        blog.revisionNote = reason

        await blog.save()

        return {
            redirectTo: "/admin/moderation",
        }
    },
})

/**
 * rejects a blog article submission with a stated reason.
 *
 * @param {Object} input — validated payload containing blogId and reason
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function rejectBlogAction(input) {
    return handleRejectBlog(input)
}
