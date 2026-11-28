/**
 * stripe singleton — lib/stripe/client.js
 *
 * creates a single stripe instance reused across server-side calls.
 * never import this in client components or edge runtime.
 */

import "server-only"
import Stripe from "stripe"

/* singleton pattern — prevents multiple instances in dev hot reload */
let stripeInstance = null

/**
 * returns the shared stripe client instance.
 *
 * @returns {Stripe} configured stripe instance
 */
export function getStripe() {
    if (!stripeInstance) {
        stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
            apiVersion: "2024-11-20.acacia",
            typescript: false,
        })
    }
    return stripeInstance
}

export default getStripe
