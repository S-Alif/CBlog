/**
 * cancel subscription server action — lib/actions/stripe/cancel-subscription-action.js
 *
 * marks the reader's stripe subscription to cancel at the end of the billing period.
 */

"use server"

import { getStripe } from "@/lib/stripe/client"
import Subscription from "@/lib/db/models/subscription"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const handleCancelSubscription = createAction({
    requireAuth: true,
    revalidationTags: ({ session }) => [
        "subscription",
        `subscription-${session.userId}`,
        "settings",
    ],
    errorMessage: "failed to cancel subscription. please try again.",
    handler: async ({ session }) => {
        const subscription = await Subscription.findOne({
            user: session.userId,
            status: { $in: ["active", "trialing"] },
        })

        if (!subscription) {
            throw new Error("no active subscription found")
        }

        const stripe = getStripe()

        /* cancel at period end so the reader keeps access until the billing cycle closes */
        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
            cancel_at_period_end: true,
        })

        await Subscription.findByIdAndUpdate(subscription._id, {
            cancelAtPeriodEnd: true,
        })

        return actionSuccess("subscription will cancel at the end of your billing period", {
            endsAt: subscription.currentPeriodEnd,
        })
    },
})

/**
 * cancels the user's subscription at the end of the billing period.
 *
 * @returns {Promise<Object>} unified action response
 */
export async function cancelSubscriptionAction() {
    return handleCancelSubscription()
}
