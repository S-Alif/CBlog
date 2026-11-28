/**
 * validate coupon server action — lib/actions/stripe/validate-coupon-action.js
 *
 * validates a story coupon code without creating a checkout session.
 * used for client-side discount previews.
 */

"use server"

import Coupon from "@/lib/db/models/coupon"
import { validateCouponSchema } from "@/lib/stripe/validation"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const handleValidateCoupon = createAction({
    requireAuth: true,
    schema: validateCouponSchema,
    errorMessage: "failed to validate coupon. please try again.",
    handler: async ({ data, session }) => {
        const { storyId, couponCode } = data

        const coupon = await Coupon.findOne({
            code: couponCode,
            story: storyId,
            isActive: true,
        })

        if (!coupon) {
            throw new Error("invalid coupon code for this story")
        }

        if (coupon.expiresAt && coupon.expiresAt < new Date()) {
            throw new Error("this coupon has expired")
        }

        const alreadyUsed = coupon.usedBy.some(
            (uid) => uid.toString() === session.userId
        )
        if (alreadyUsed) {
            throw new Error("you have already used this coupon")
        }

        return actionSuccess("coupon applied", {
            discount: coupon.discountPercent,
            code: coupon.code,
        })
    },
})

/**
 * validates a coupon code for a story without creating a checkout session.
 *
 * @param {Object} input — validated storyId and couponCode payload
 * @returns {Promise<Object>} unified action response with discount data
 */
export async function validateCouponAction(input) {
    return handleValidateCoupon(input)
}
