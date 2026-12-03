/**
 * start subscription server action — lib/actions/stripe/start-subscription-action.js
 *
 * creates a stripe checkout session for the $3.99/month platform subscription.
 */

"use server"

import { getStripe } from "@/lib/stripe/client"
import Subscription from "@/lib/db/models/subscription"
import { PERMISSIONS } from "@/lib/constants/roles"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { getStripeEnv } from "@/lib/constants/server-env"
import { createAction } from "@/lib/actions/create-action"

/**
 * creates a stripe checkout session for the monthly subscription.
 */
export const startSubscriptionAction = createAction({
    requiredPermissions: [PERMISSIONS.SUBSCRIBE_PLATFORM],
    errorMessage: "failed to start subscription checkout. please try again.",
    handler: async ({ session }) => {
        const { subscriptionPriceId } = getStripeEnv()
        const existing = await Subscription.findOne({
            user: session.userId,
            status: { $in: ["active", "trialing", "past_due"] },
        })

        if (existing) {
            throw new Error("you already have an active subscription")
        }

        if (!subscriptionPriceId) {
            throw new Error("subscription is not configured yet — contact support")
        }

        const stripe = getStripe()

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "subscription",
            payment_method_types: ["card"],
            line_items: [
                {
                    price: subscriptionPriceId,
                    quantity: 1,
                },
            ],
            success_url: `${PUBLIC_ENV.APP_URL}/subscribe/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${PUBLIC_ENV.APP_URL}/subscribe`,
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
