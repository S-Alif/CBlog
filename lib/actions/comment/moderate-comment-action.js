/**
 * moderate comment server action — lib/actions/comment/moderate-comment-action.js
 *
 * empowers moderators and administrators to hide abusive comments, restore
 * previously hidden comments, or clear false-positive community flags.
 */

"use server"

import Comment from "@/lib/db/models/comment"
import { moderateCommentSchema } from "@/lib/comment/validation"
import { revalidateCommentTarget } from "@/lib/comment/revalidate-target"
import { PERMISSIONS } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * applies a moderator enforcement action (hide, restore, or clear flags) to a comment.
 */
export const moderateCommentAction = createAction({
    requiredPermissions: [PERMISSIONS.MODERATE_COMMENTS],
    schema: moderateCommentSchema,
    revalidationTags: ["comments"],
    errorMessage: "failed to moderate comment. please try again.",
    handler: async ({ data, session }) => {
        const { commentId, decision, note } = data

        const comment = await Comment.findById(commentId)
        if (!comment) {
            throw new Error("comment not found")
        }

        if (decision === "hide") {
            comment.status = "hidden"
            comment.moderationNote = note || "hidden by moderator"
            comment.moderatedBy = session.userId
            comment.moderatedAt = new Date()
        } else if (decision === "restore") {
            comment.status = "visible"
            comment.moderationNote = ""
            comment.flaggedBy = []
            comment.flagCount = 0
            comment.moderatedBy = session.userId
            comment.moderatedAt = new Date()
        } else if (decision === "clear_flags") {
            comment.flaggedBy = []
            comment.flagCount = 0
            comment.moderatedBy = session.userId
            comment.moderatedAt = new Date()
        }

        await comment.save()

        await revalidateCommentTarget(
            comment.targetType,
            comment.targetId.toString()
        )

        const messageMap = {
            hide: "comment hidden from public threads",
            restore: "comment restored to visible thread",
            clear_flags: "community flags cleared",
        }

        return actionSuccess(messageMap[decision] || "moderation updated", {
            status: comment.status,
            flagCount: comment.flagCount,
        })
    },
})
