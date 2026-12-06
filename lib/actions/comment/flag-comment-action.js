/**
 * flag comment server action — lib/actions/comment/flag-comment-action.js
 *
 * allows members to flag inappropriate or abusive comments for moderator review
 * without duplicate voting from the same account.
 */

"use server"

import Comment from "@/lib/db/models/comment"
import { commentIdSchema } from "@/lib/comment/validation"
import { revalidateCommentTarget } from "@/lib/comment/revalidate-target"
import { PERMISSIONS } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * logs a unique member flag against a visible comment.
 */
export const flagCommentAction = createAction({
    requiredPermissions: [PERMISSIONS.CREATE_REPORT],
    schema: commentIdSchema,
    revalidationTags: ["comments"],
    errorMessage: "failed to flag comment. please try again.",
    handler: async ({ data, session }) => {
        const { commentId } = data

        const comment = await Comment.findById(commentId)
        if (!comment || comment.status !== "visible") {
            throw new Error("comment is unavailable")
        }

        if (comment.author.toString() === session.userId) {
            throw new Error("you cannot flag your own comment")
        }

        const alreadyFlagged = (comment.flaggedBy || []).some(
            (uid) => uid.toString() === session.userId
        )

        if (alreadyFlagged) {
            throw new Error("you have already flagged this comment")
        }

        comment.flaggedBy.push(session.userId)
        comment.flagCount = Number(comment.flagCount || 0) + 1
        await comment.save()

        await revalidateCommentTarget(
            comment.targetType,
            comment.targetId.toString()
        )

        return actionSuccess("comment flagged for moderator review", {
            flagCount: comment.flagCount,
        })
    },
})
