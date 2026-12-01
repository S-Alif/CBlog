/**
 * delete blog server action — lib/actions/blog/delete-blog-action.js
 *
 * deletes a blog post after verifying author ownership or admin role.
 */

"use server"

import { z } from "zod"
import Blog from "@/lib/db/models/blog"
import { objectIdSchema } from "@/lib/validation/common"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const deleteBlogSchema = z.object({
    blogId: objectIdSchema,
})

/**
 * deletes a blog post by id.
 */
export const deleteBlogAction = createAction({
    requiredPermissions: [PERMISSIONS.WRITE_BLOG],
    schema: deleteBlogSchema,
    revalidationTags: ({ data }) => ["blogs", "my-blogs", `blog-${data.blogId}`],
    errorMessage: "failed to delete blog. please try again.",
    handler: async ({ data, session }) => {
        const { blogId } = data
        const blog = await Blog.findById(blogId)

        if (!blog) {
            throw new Error("blog not found")
        }

        const isAuthor = blog.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to delete this blog")
        }

        await Blog.findByIdAndDelete(blogId)

        return actionSuccess("blog deleted successfully", {
            blogId,
        })
    },
})
