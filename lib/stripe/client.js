/**
 * stripe singleton — lib/stripe/client.js
 *
 * creates a single stripe instance reused across server-side calls.
 * reads credentials from centralized server-env constants.
 */

import "server-only"
import Stripe from "stripe"
import { getStripeEnv } from "@/lib/constants/server-env"

/* singleton pattern — prevents multiple instances in dev hot reload */
let stripeInstance = null

/**
 * returns the shared stripe client instance.
 *
 * @returns {Stripe} configured stripe instance
 */
export function getStripe() {
    if (!stripeInstance) {
        const { secretKey } = getStripeEnv()
        if (!secretKey) {
            throw new Error("stripe secret key is missing in environment configuration")
        }

        stripeInstance = new Stripe(secretKey, {
            apiVersion: "2024-11-20.acacia",
            typescript: false,
        })
    }
    return stripeInstance
}

export default getStripe
