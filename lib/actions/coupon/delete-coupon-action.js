/**
 * delete coupon server action — lib/actions/coupon/delete-coupon-action.js
 *
 * removes the coupon attached to a story so the writer can start fresh.
 */

"use server"

import Story from "@/lib/db/models/story"
import Coupon from "@/lib/db/models/coupon"
import { couponStoryIdSchema } from "@/lib/coupon/validation"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * deletes the coupon attached to a story.
 */
export const deleteCouponAction = createAction({
    requiredPermissions: [PERMISSIONS.CREATE_COUPON],
    schema: couponStoryIdSchema,
    revalidationTags: ({ data }) => [
        "stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to delete coupon. please try again.",
    handler: async ({ data, session }) => {
        const { storyId } = data

        const story = await Story.findById(storyId)
        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to delete coupons for this story")
        }

        const deleted = await Coupon.findOneAndDelete({ story: storyId })
        if (!deleted) {
            throw new Error("no coupon found to delete")
        }

        return actionSuccess("coupon removed successfully", {
            storyId,
        })
    },
})
