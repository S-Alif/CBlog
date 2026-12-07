/**
 * toggle follow server action — lib/actions/follow/toggle-follow-action.js
 *
 * allows authenticated members with FOLLOW_WRITER permission to follow or
 * unfollow any non-banned creator account cleanly and idempotently.
 */

"use server"

import { revalidatePath } from "next/cache"
import Follow from "@/lib/db/models/follow"
import User from "@/lib/db/models/user"
import { toggleFollowSchema } from "@/lib/follow/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * toggles a follow relationship between the authenticated member and target creator.
 */
export const toggleFollowAction = createAction({
    requiredPermissions: [PERMISSIONS.FOLLOW_WRITER],
    schema: toggleFollowSchema,
    revalidationTags: ({ data }) => [
        "follows",
        `user-follows-${data.targetUserId}`,
    ],
    errorMessage: "failed to update follow state. please try again.",
    handler: async ({ data, session }) => {
        const { targetUserId } = data

        if (session.userId === targetUserId) {
            throw new Error("you cannot follow your own account")
        }

        const targetUser = await User.findById(targetUserId)
            .select("name username isBanned")
            .lean()

        if (!targetUser || targetUser.isBanned) {
            throw new Error("target creator account is unavailable")
        }

        const existingEdge = await Follow.findOne({
            follower: session.userId,
            following: targetUserId,
        })

        let isFollowing = false

        if (existingEdge) {
            await Follow.findByIdAndDelete(existingEdge._id)
            isFollowing = false
        } else {
            await Follow.create({
                follower: session.userId,
                following: targetUserId,
            })
            isFollowing = true
        }

        const followersCount = await Follow.countDocuments({ following: targetUserId })

        const profileHandle = targetUser.username || targetUser._id.toString()
        revalidatePath(`/profile/${profileHandle}`)
        revalidatePath(ROUTES.FOLLOWING)
        revalidatePath(ROUTES.HOME)

        return actionSuccess(
            isFollowing
                ? `following ${targetUser.name}`
                : `unfollowed ${targetUser.name}`,
            {
                isFollowing,
                followersCount,
            }
        )
    },
})
