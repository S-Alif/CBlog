/**
 * purchase story server action — lib/actions/stripe/purchase-story-action.js
 *
 * initiates a stripe checkout session for a full story bundle,
 * enforcing the 3 full-story/month purchase limit and applying optional coupons.
 */

"use server"

import { getStripe } from "@/lib/stripe/client"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import Purchase from "@/lib/db/models/purchase"
import Coupon from "@/lib/db/models/coupon"
import { calculateStoryPricing } from "@/lib/story/pricing"
import { purchaseStorySchema } from "@/lib/stripe/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { createAction } from "@/lib/actions/create-action"

/**
 * creates a stripe checkout session for a full story purchase.
 */
export const purchaseStoryAction = createAction({
    requiredPermissions: [PERMISSIONS.PURCHASE_STORY],
    schema: purchaseStorySchema,
    errorMessage: "failed to start checkout. please try again.",
    handler: async ({ data, session }) => {
        const { storyId, couponCode } = data

        const story = await Story.findById(storyId).lean()
        if (!story) {
            throw new Error("story not found")
        }

        /* enforce monthly full-story purchase cap (3 per month) */
        const purchaseMonth = new Date().toISOString().slice(0, 7)
        const monthlyFullPurchases = await Purchase.countDocuments({
            user: session.userId,
            purchaseType: "story",
            purchaseMonth,
            status: "fulfilled",
        })

        if (monthlyFullPurchases >= PRICING_CONSTANTS.MAX_MONTHLY_FULL_PURCHASES) {
            throw new Error("you have reached the 3 full-story purchase limit for this month")
        }

        const existingPurchase = await Purchase.findOne({
            user: session.userId,
            story: storyId,
            purchaseType: "story",
            status: "fulfilled",
        })

        if (existingPurchase) {
            throw new Error("you already own this story")
        }

        const chapters = await Chapter.find({
            story: storyId,
            status: "published",
        }).lean()

        const pricing = calculateStoryPricing(
            chapters,
            story.isFreePreview,
            story.discountPercent || 15,
            story.isPlatformStory
        )

        if (pricing.discountedTotal <= 0) {
            throw new Error("this story has no paid chapters")
        }

        /* resolve coupon discount if code was provided */
        let appliedDiscount = 0
        let resolvedCoupon = null

        if (couponCode) {
            const coupon = await Coupon.findOne({
                code: couponCode,
                story: storyId,
                isActive: true,
            })

            if (!coupon) {
                throw new Error("invalid or expired coupon code")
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

            appliedDiscount = coupon.discountPercent
            resolvedCoupon = coupon
        }

        const finalTotal = appliedDiscount > 0
            ? Number((pricing.discountedTotal * (1 - appliedDiscount / 100)).toFixed(2))
            : pricing.discountedTotal

        const amountCents = Math.round(finalTotal * 100)
        const stripe = getStripe()

        /* create pending purchase record so the webhook can fulfill it after payment */
        const pendingPurchase = await Purchase.create({
            user: session.userId,
            story: storyId,
            purchaseType: "story",
            amountPaid: amountCents,
            couponCode: resolvedCoupon ? resolvedCoupon.code : null,
            discountApplied: appliedDiscount,
            stripePaymentIntentId: `pi_pending_${Date.now()}`,
            status: "pending",
            purchaseMonth,
        })

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "payment",
            payment_method_types: ["card"],
            line_items: [
                {
                    price_data: {
                        currency: "usd",
                        product_data: {
                            name: story.title,
                            description: `Full story — all ${pricing.paidChaptersCount} paid chapters`,
                        },
                        unit_amount: amountCents,
                    },
                    quantity: 1,
                },
            ],
            success_url: `${PUBLIC_ENV.APP_URL}/purchase/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${PUBLIC_ENV.APP_URL}/story/${story.slug}`,
            metadata: {
                type: "story_purchase",
                userId: session.userId,
                storyId: storyId.toString(),
                purchaseId: pendingPurchase._id.toString(),
                couponCode: resolvedCoupon ? resolvedCoupon.code : "",
                purchaseMonth,
            },
        })

        await Purchase.findByIdAndUpdate(pendingPurchase._id, {
            stripeSessionId: checkoutSession.id,
        })

        return {
            redirectTo: checkoutSession.url,
        }
    },
})
