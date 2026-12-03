/**
 * subscribe button — components/subscription/subscribe-button.jsx
 *
 * client component that fires the subscription checkout action.
 * redirects to login if the user is not authenticated.
 */

"use client"

import { useTransition } from "react"
import { startSubscriptionAction } from "@/lib/actions/stripe/start-subscription-action"

/**
 * @param {{ isLoggedIn: boolean }} props
 */
export default function SubscribeButton({ isLoggedIn }) {
    const [isPending, startTransition] = useTransition()

    /** handles subscription checkout initiation */
    function handleSubscribe() {
        startTransition(async () => {
            await startSubscriptionAction()
        })
    }

    if (!isLoggedIn) {
        return (
            <a
                href="/login?next=/subscribe"
                className="block w-full text-center px-4 py-3 rounded-lg bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
            >
                Sign in to subscribe
            </a>
        )
    }

    return (
        <button
            onClick={handleSubscribe}
            disabled={isPending}
            className="w-full px-4 py-3 rounded-lg bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
            {isPending ? "Redirecting to checkout..." : "Subscribe for $3.99/month"}
        </button>
    )
}
