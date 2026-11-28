/**
 * start subscription server action — lib/actions/stripe/start-subscription-action.js
 *
 * creates a stripe checkout session for the $3.99/month platform subscription.
 */

"use server"

import { getStripe } from "@/lib/stripe/client"
import Subscription from "@/lib/db/models/subscription"
import { createAction } from "@/lib/actions/create-action"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
const SUBSCRIPTION_PRICE_ID = process.env.STRIPE_SUBSCRIPTION_PRICE_ID || ""

const handleStartSubscription = createAction({
    requireAuth: true,
    errorMessage: "failed to start subscription checkout. please try again.",
    handler: async ({ session }) => {
        const existing = await Subscription.findOne({
            user: session.userId,
            status: { $in: ["active", "trialing", "past_due"] },
        })

        if (existing) {
            throw new Error("you already have an active subscription")
        }

        if (!SUBSCRIPTION_PRICE_ID) {
            throw new Error("subscription is not configured yet — contact support")
        }

        const stripe = getStripe()

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "subscription",
            payment_method_types: ["card"],
            line_items: [
                {
                    price: SUBSCRIPTION_PRICE_ID,
                    quantity: 1,
                },
            ],
            success_url: `${APP_URL}/subscribe/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${APP_URL}/subscribe`,
            metadata: {
                type: "subscription",
                userId: session.userId,
            },
        })

        return {
            redirectTo: checkoutSession.url,
        }
    },
})

/**
 * creates a stripe checkout session for the monthly subscription.
 *
 * @returns {Promise<Object|void>} unified error response or redirects to stripe
 */
export async function startSubscriptionAction() {
    return handleStartSubscription()
}
