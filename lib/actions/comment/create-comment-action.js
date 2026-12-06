/**
 * create comment server action — lib/actions/comment/create-comment-action.js
 *
 * allows authenticated members with CREATE_COMMENT permission to post top-level
 * comments or threaded replies on published blogs and stories.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Comment from "@/lib/db/models/comment"
import {
    COMMENT_MAX_DEPTH,
    createCommentSchema,
} from "@/lib/comment/validation"
import { revalidateCommentTarget } from "@/lib/comment/revalidate-target"
import { PERMISSIONS } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * posts a new comment or nested reply on a published blog or story.
 */
export const createCommentAction = createAction({
    requiredPermissions: [PERMISSIONS.CREATE_COMMENT],
    schema: createCommentSchema,
    revalidationTags: ({ data }) => [
        "comments",
        `${data.targetType}-${data.targetId}`,
    ],
    errorMessage: "failed to post comment. please try again.",
    handler: async ({ data, session }) => {
        const { targetType, targetId, parentCommentId, content } = data

        const TargetModel = targetType === "blog" ? Blog : Story
        const targetModelName = targetType === "blog" ? "Blog" : "Story"

        const targetDoc = await TargetModel.findById(targetId)
            .select("status slug")
            .lean()

        if (!targetDoc || targetDoc.status !== "published") {
            throw new Error("comments can only be posted on published works")
        }

        let resolvedParentId = null
        let resolvedRootId = null
        let resolvedDepth = 0

        if (parentCommentId) {
            const parentDoc = await Comment.findById(parentCommentId).lean()

            if (
                !parentDoc
                || parentDoc.status !== "visible"
                || parentDoc.targetType !== targetType
                || parentDoc.targetId.toString() !== targetId
            ) {
                throw new Error("parent comment is unavailable")
            }

            resolvedParentId = parentDoc._id
            resolvedRootId = parentDoc.rootComment || parentDoc._id
            resolvedDepth = Math.min(
                COMMENT_MAX_DEPTH,
                Number(parentDoc.depth || 0) + 1
            )
        }

        const created = await Comment.create({
            targetType,
            targetModel: targetModelName,
            targetId,
            author: session.userId,
            parentComment: resolvedParentId,
            rootComment: resolvedRootId,
            depth: resolvedDepth,
            content,
        })

        await revalidateCommentTarget(targetType, targetId)

        return actionSuccess(
            parentCommentId ? "reply posted" : "comment posted",
            {
                commentId: created._id.toString(),
            }
        )
    },
})
