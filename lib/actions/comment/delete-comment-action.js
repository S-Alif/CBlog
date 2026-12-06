/**
 * delete comment server action — lib/actions/comment/delete-comment-action.js
 *
 * deletes leaf comments directly or soft-deletes parent comments that still
 * hold active replies so threaded discussions remain structurally intact.
 */

"use server"

import Comment from "@/lib/db/models/comment"
import { commentIdSchema } from "@/lib/comment/validation"
import { revalidateCommentTarget } from "@/lib/comment/revalidate-target"
import {
    PERMISSIONS,
    hasPermission,
} from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * deletes a comment when triggered by its author or a comment moderator.
 */
export const deleteCommentAction = createAction({
    requireAuth: true,
    schema: commentIdSchema,
    revalidationTags: ["comments"],
    errorMessage: "failed to delete comment. please try again.",
    handler: async ({ data, session }) => {
        const { commentId } = data

        const comment = await Comment.findById(commentId)
        if (!comment) {
            throw new Error("comment not found")
        }

        const isOwner = comment.author.toString() === session.userId
        const isModerator = hasPermission(session.roles, PERMISSIONS.MODERATE_COMMENTS)

        if (!isOwner && !isModerator) {
            throw new Error("you do not have permission to delete this comment")
        }

        const targetType = comment.targetType
        const targetId = comment.targetId.toString()

        const hasReplies = await Comment.exists({ parentComment: comment._id })

        if (hasReplies) {
            comment.status = "deleted"
            comment.content = "[removed]"
            if (!isOwner && isModerator) {
                comment.moderationNote = "removed by moderator"
                comment.moderatedBy = session.userId
                comment.moderatedAt = new Date()
            }
            await comment.save()
        } else {
            await Comment.findByIdAndDelete(comment._id)
        }

        await revalidateCommentTarget(targetType, targetId)

        return actionSuccess("comment removed")
    },
})
