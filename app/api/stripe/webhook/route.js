/**
 * stripe webhook handler — app/api/stripe/webhook/route.js
 *
 * receives and verifies events from stripe.
 * fulfills purchases and syncs subscription state after confirmed payments.
 */

import { headers } from "next/headers"
import { getStripe } from "@/lib/stripe/client"
import { getStripeEnv } from "@/lib/constants/server-env"
import connectToDatabase from "@/lib/db/connect"
import Subscription from "@/lib/db/models/subscription"
import {
    fulfillPurchaseFromSession,
    fulfillSubscriptionFromSession,
} from "@/lib/stripe/fulfillment"

/**
 * syncs subscription state changes (renewals, cancellations, failures).
 *
 * @param {Object} stripeSubscription — stripe subscription object from event
 */
async function handleSubscriptionUpdated(stripeSubscription) {
    const existingSubscription = await Subscription.findOne({
        stripeSubscriptionId: stripeSubscription.id,
    })

    if (!existingSubscription) return

    const previousPeriodEnd = existingSubscription.currentPeriodEnd?.getTime()
    const newPeriodEnd = stripeSubscription.current_period_end * 1000
    const isRenewal = newPeriodEnd > (previousPeriodEnd || 0)

    const updateData = {
        status: stripeSubscription.status,
        currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
        currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    }

    /* reset monthly slots on renewal */
    if (isRenewal) {
        updateData.slotsUsedThisPeriod = 0
        updateData.slotEntries = []
    }

    await Subscription.findByIdAndUpdate(existingSubscription._id, updateData)
}

/**
 * post handler — stripe sends all webhook events here.
 * signature verification rejects any tampered or spoofed requests.
 *
 * @param {Request} req — incoming http request
 * @returns {Response} 200 ok or error status
 */
export async function POST(req) {
    const body = await req.text()
    const headersList = await headers()
    const signature = headersList.get("stripe-signature")
    const { webhookSecret } = getStripeEnv()

    if (!signature || !webhookSecret) {
        return new Response("missing stripe signature or webhook secret", { status: 400 })
    }

    const stripe = getStripe()

    let event

    try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
        console.error("webhook signature verification failed:", err.message)
        return new Response(`webhook error: ${err.message}`, { status: 400 })
    }

    await connectToDatabase()

    try {
        switch (event.type) {
            case "checkout.session.completed": {
                const session = event.data.object

                if (session.payment_status !== "paid") break

                const { type } = session.metadata || {}

                if (type === "story_purchase" || type === "chapter_purchase") {
                    await fulfillPurchaseFromSession(session)
                } else if (type === "subscription") {
                    await fulfillSubscriptionFromSession(session, stripe)
                }

                break
            }

            case "customer.subscription.updated": {
                await handleSubscriptionUpdated(event.data.object)
                break
            }

            case "customer.subscription.deleted": {
                /* mark as canceled in our db */
                await Subscription.findOneAndUpdate(
                    { stripeSubscriptionId: event.data.object.id },
                    { status: "canceled" }
                )
                break
            }

            case "invoice.payment_failed": {
                const invoice = event.data.object
                if (invoice.subscription) {
                    await Subscription.findOneAndUpdate(
                        { stripeSubscriptionId: invoice.subscription },
                        { status: "past_due" }
                    )
                }
                break
            }

            default:
                /* ignore unhandled event types */
                break
        }
    } catch (err) {
        console.error("webhook handler error:", err)
        return new Response("internal webhook error", { status: 500 })
    }

    return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
    })
}
