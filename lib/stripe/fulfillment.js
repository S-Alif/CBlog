/**
 * stripe checkout fulfillment helpers — lib/stripe/fulfillment.js
 *
 * shared server-only idempotent fulfillment logic invoked by both the
 * stripe webhook route and checkout success pages so local/async payments resolve reliably.
 */

import "server-only"
import connectToDatabase from "@/lib/db/connect"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import Coupon from "@/lib/db/models/coupon"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { getStripe } from "@/lib/stripe/client"

/**
 * extracts the string payment intent id from a stripe checkout session.
 *
 * @param {Object} checkoutSession — stripe checkout session payload
 * @param {string} fallbackPurchaseId — local purchase document id
 * @returns {string} normalized payment intent identifier
 */
function resolvePaymentIntentId(checkoutSession, fallbackPurchaseId) {
    if (typeof checkoutSession?.payment_intent === "string" && checkoutSession.payment_intent) {
        return checkoutSession.payment_intent
    }

    if (checkoutSession?.payment_intent?.id) {
        return checkoutSession.payment_intent.id
    }

    return `pi_${fallbackPurchaseId}`
}

/**
 * fulfills a pending story or chapter purchase from a paid stripe session.
 *
 * @param {Object} checkoutSession — completed stripe checkout session
 * @returns {Promise<{ purchase: Object|null, story: Object|null, chapter: Object|null }>} fulfillment result
 */
export async function fulfillPurchaseFromSession(checkoutSession) {
    const { purchaseId, couponCode, userId, storyId, chapterId } = checkoutSession?.metadata || {}

    if (!purchaseId) {
        return {
            purchase: null,
            story: null,
            chapter: null,
        }
    }

    await connectToDatabase()

    const paymentIntentId = resolvePaymentIntentId(checkoutSession, purchaseId)

    /* fulfill pending purchase without overwriting refunded records */
    const purchase = await Purchase.findOneAndUpdate(
        {
            _id: purchaseId,
            status: { $in: ["pending", "fulfilled"] },
        },
        {
            $set: {
                status: "fulfilled",
                stripePaymentIntentId: paymentIntentId,
                stripeSessionId: checkoutSession.id || "",
            },
        },
        {
            returnDocument: "after",
        }
    ).lean()

    /* record coupon redemption once per reader */
    if (couponCode && userId && storyId) {
        await Coupon.findOneAndUpdate(
            {
                code: couponCode,
                story: storyId,
            },
            {
                $addToSet: { usedBy: userId },
            }
        )
    }

    const [story, chapter] = await Promise.all([
        storyId ? Story.findById(storyId).select("title slug").lean() : null,
        chapterId ? Chapter.findById(chapterId).select("title chapterNumber").lean() : null,
    ])

    return {
        purchase,
        story,
        chapter,
    }
}

/**
 * activates or updates the reader's monthly subscription record from a paid checkout session.
 *
 * @param {Object} checkoutSession — completed stripe checkout session
 * @param {Object} stripeClient — configured stripe sdk instance
 * @returns {Promise<Object|null>} updated subscription document
 */
export async function fulfillSubscriptionFromSession(checkoutSession, stripeClient = getStripe()) {
    const { userId } = checkoutSession?.metadata || {}

    if (!userId || !checkoutSession?.subscription) {
        return null
    }

    await connectToDatabase()

    const subscriptionId = typeof checkoutSession.subscription === "string"
        ? checkoutSession.subscription
        : checkoutSession.subscription.id

    const stripeSubscription = await stripeClient.subscriptions.retrieve(subscriptionId)
    const existingSubscription = await Subscription.findOne({ user: userId }).lean()
    const isFreshSubscription = !existingSubscription || existingSubscription.stripeSubscriptionId !== stripeSubscription.id

    const updatePayload = {
        user: userId,
        stripeSubscriptionId: stripeSubscription.id,
        stripeCustomerId: stripeSubscription.customer,
        status: stripeSubscription.status,
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    }

    if (isFreshSubscription) {
        updatePayload.slotsUsedThisPeriod = 0
        updatePayload.slotEntries = []
    }

    return Subscription.findOneAndUpdate(
        { user: userId },
        { $set: updatePayload },
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
        }
    ).lean()
}

/**
 * verifies a stripe checkout session directly on the success page and runs fulfillment.
 * ensures purchases and subscriptions unlock immediately even when local webhooks lag or are unforwarded.
 *
 * @param {string} sessionId — stripe checkout session id from query string
 * @param {string} [expectedUserId] — active logged-in user id to enforce session ownership
 * @returns {Promise<{ verified: boolean, type: string|null, story: Object|null, chapter: Object|null }>} verification outcome
 */
export async function verifyAndFulfillCheckoutSession(sessionId, expectedUserId) {
    if (!sessionId || typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
        return {
            verified: false,
            type: null,
            story: null,
            chapter: null,
        }
    }

    try {
        const stripe = getStripe()
        const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId)

        if (!checkoutSession || checkoutSession.payment_status !== "paid") {
            return {
                verified: false,
                type: null,
                story: null,
                chapter: null,
            }
        }

        const metadataUserId = checkoutSession.metadata?.userId
        if (expectedUserId && metadataUserId && metadataUserId !== expectedUserId) {
            return {
                verified: false,
                type: null,
                story: null,
                chapter: null,
            }
        }

        const checkoutType = checkoutSession.metadata?.type || null

        if (checkoutType === "story_purchase" || checkoutType === "chapter_purchase") {
            const result = await fulfillPurchaseFromSession(checkoutSession)
            return {
                verified: Boolean(result.purchase),
                type: checkoutType,
                story: result.story,
                chapter: result.chapter,
            }
        }

        if (checkoutType === "subscription") {
            const subscription = await fulfillSubscriptionFromSession(checkoutSession, stripe)
            return {
                verified: Boolean(subscription),
                type: checkoutType,
                story: null,
                chapter: null,
            }
        }

        return {
            verified: false,
            type: checkoutType,
            story: null,
            chapter: null,
        }
    } catch (error) {
        console.error("checkout session verification failed:", error)
        return {
            verified: false,
            type: null,
            story: null,
            chapter: null,
        }
    }
}
