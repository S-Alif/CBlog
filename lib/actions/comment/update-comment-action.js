/**
 * update comment server action — lib/actions/comment/update-comment-action.js
 *
 * allows comment authors to edit the text of their own visible comments.
 */

"use server"

import Comment from "@/lib/db/models/comment"
import { updateCommentSchema } from "@/lib/comment/validation"
import { revalidateCommentTarget } from "@/lib/comment/revalidate-target"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * updates a user's own visible comment body and marks it edited.
 */
export const updateCommentAction = createAction({
    requireAuth: true,
    schema: updateCommentSchema,
    revalidationTags: ["comments"],
    errorMessage: "failed to update comment. please try again.",
    handler: async ({ data, session }) => {
        const { commentId, content } = data

        const comment = await Comment.findById(commentId)
        if (!comment || comment.status !== "visible") {
            throw new Error("comment is unavailable for editing")
        }

        if (comment.author.toString() !== session.userId) {
            throw new Error("you can only edit your own comments")
        }

        comment.content = content
        comment.isEdited = true
        comment.editedAt = new Date()
        await comment.save()

        await revalidateCommentTarget(
            comment.targetType,
            comment.targetId.toString()
        )

        return actionSuccess("comment updated", {
            commentId: comment._id.toString(),
        })
    },
})
