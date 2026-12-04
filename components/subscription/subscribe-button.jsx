/**
 * subscribe button — components/subscription/subscribe-button.jsx
 *
 * client component initiating stripe checkout for the monthly reader pass.
 * redirects guests to sign in first.
 */

"use client"

import Link from "next/link"
import { useTransition } from "react"
import { startSubscriptionAction } from "@/lib/actions/stripe/start-subscription-action"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders primary monthly pass subscription cta.
 *
 * @param {Object} props — component props
 * @param {boolean} props.isLoggedIn — whether visitor is signed in
 * @returns {JSX.Element} subscription button or sign-in link
 */
export default function SubscribeButton({ isLoggedIn }) {
    const [isPending, startTransition] = useTransition()

    /**
     * invokes stripe checkout session creation.
     */
    function handleSubscribe() {
        startTransition(async () => {
            await startSubscriptionAction()
        })
    }

    if (!isLoggedIn) {
        return (
            <Link
                href={`${ROUTES.LOGIN}?next=${ROUTES.SUBSCRIBE}`}
                className="block w-full text-center px-4 py-3 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent-hover transition-colors shadow-xs"
            >
                Sign in to subscribe
            </Link>
        )
    }

    return (
        <button
            type="button"
            onClick={handleSubscribe}
            disabled={isPending}
            className="w-full px-4 py-3 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-xs"
        >
            {isPending ? "Redirecting to checkout..." : "Subscribe for $3.99/month"}
        </button>
    )
}
