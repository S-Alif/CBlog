/**
 * toggle coupon server action — lib/actions/coupon/toggle-coupon-action.js
 *
 * activates or pauses an existing story coupon without deleting redemption history.
 */

"use server"

import Story from "@/lib/db/models/story"
import Coupon from "@/lib/db/models/coupon"
import { couponStoryIdSchema } from "@/lib/coupon/validation"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const handleToggleCoupon = createAction({
    allowedRoles: ["writer", "admin"],
    schema: couponStoryIdSchema,
    revalidationTags: ({ data }) => [
        "stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to toggle coupon status. please try again.",
    handler: async ({ data, session }) => {
        const { storyId } = data

        const story = await Story.findById(storyId)
        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to modify coupons for this story")
        }

        const coupon = await Coupon.findOne({ story: storyId })
        if (!coupon) {
            throw new Error("no coupon found for this story")
        }

        coupon.isActive = !coupon.isActive
        await coupon.save()

        return actionSuccess(
            coupon.isActive ? "coupon activated" : "coupon paused",
            {
                isActive: coupon.isActive,
            }
        )
    },
})

/**
 * toggles a story coupon between active and paused states.
 *
 * @param {Object} input — payload containing storyId
 * @returns {Promise<Object>} unified action response
 */
export async function toggleCouponAction(input) {
    return handleToggleCoupon(input)
}
