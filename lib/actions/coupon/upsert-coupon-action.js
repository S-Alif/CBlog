/**
 * upsert coupon server action — lib/actions/coupon/upsert-coupon-action.js
 *
 * creates or updates the single coupon attached to a story.
 * writers can have one coupon per story, valid once per reader.
 */

"use server"

import Story from "@/lib/db/models/story"
import Coupon from "@/lib/db/models/coupon"
import { couponFormSchema } from "@/lib/coupon/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/* extend client form schema with story id */
const upsertCouponSchema = couponFormSchema.extend({
    storyId: objectIdSchema,
})

const handleUpsertCoupon = createAction({
    allowedRoles: ["writer", "admin"],
    schema: upsertCouponSchema,
    revalidationTags: ({ data }) => [
        "stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to save coupon. please try again.",
    handler: async ({ data, session }) => {
        const {
            storyId,
            code,
            discountPercent,
            expiresAt,
            isActive,
        } = data

        const story = await Story.findById(storyId)

        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to manage coupons for this story")
        }

        /* parse and validate optional expiry date */
        let parsedExpiry = null
        if (expiresAt) {
            const expiryDate = new Date(expiresAt)
            if (Number.isNaN(expiryDate.getTime())) {
                throw new Error("invalid expiration date provided", {
                    cause: {
                        expiresAt: ["please choose a valid date"],
                    },
                })
            }

            /* set expiry to end of selected day */
            expiryDate.setHours(23, 59, 59, 999)
            if (expiryDate <= new Date()) {
                throw new Error("expiration date must be in the future", {
                    cause: {
                        expiresAt: ["expiration date must be in the future"],
                    },
                })
            }

            parsedExpiry = expiryDate
        }

        /* ensure coupon code is unique across all other stories */
        const conflictingCoupon = await Coupon.findOne({
            code,
            story: { $ne: storyId },
        })

        if (conflictingCoupon) {
            throw new Error("this coupon code is already in use on another story", {
                cause: {
                    code: ["this coupon code is already in use — pick another code"],
                },
            })
        }

        const savedCoupon = await Coupon.findOneAndUpdate(
            { story: storyId },
            {
                author: story.author,
                story: storyId,
                code,
                discountPercent,
                expiresAt: parsedExpiry,
                isActive,
            },
            {
                upsert: true,
                new: true,
                runValidators: true,
            }
        )

        return actionSuccess("coupon saved successfully", {
            coupon: {
                _id: savedCoupon._id.toString(),
                code: savedCoupon.code,
                discountPercent: savedCoupon.discountPercent,
                isActive: savedCoupon.isActive,
                expiresAt: savedCoupon.expiresAt ? savedCoupon.expiresAt.toISOString() : "",
                usedCount: savedCoupon.usedBy?.length || 0,
            },
        })
    },
})

/**
 * creates or updates the coupon code for a story.
 *
 * @param {Object} input — validated coupon fields and storyId
 * @returns {Promise<Object>} unified action response with saved coupon
 */
export async function upsertCouponAction(input) {
    return handleUpsertCoupon(input)
}
