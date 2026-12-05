/**
 * subscription success page — app/(main)/subscribe/success/page.jsx
 *
 * confirmation screen shown after returning from stripe subscription checkout.
 * verifies the checkout session directly and activates subscription immediately
 * so local development works reliably even without forwarded stripe webhooks.
 */

import { Suspense } from "react"
import Link from "next/link"
import { getSession } from "@/lib/auth/session"
import { verifyAndFulfillCheckoutSession } from "@/lib/stripe/fulfillment"
import { ROUTES } from "@/lib/constants/routes"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Subscribed! — StoryBlogs",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * verifies subscription checkout completion and shows quick links.
 *
 * @param {Object} props — inner props
 * @param {Promise<{ session_id?: string }>} props.searchParams — async url query params
 * @returns {Promise<JSX.Element>} rendered confirmation body
 */
async function SubscribeSuccessContent({ searchParams }) {
    const resolvedSearchParams = await searchParams
    const stripeSessionId = resolvedSearchParams?.session_id
    const activeSession = await getSession()

    await verifyAndFulfillCheckoutSession(
        stripeSessionId,
        activeSession?.userId
    )

    return (
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 text-center space-y-6 shadow-2xs">
            {/* success icon */}
            <div className="w-14 h-14 mx-auto rounded-full bg-success/10 border border-success/25 flex items-center justify-center">
                <svg
                    className="w-7 h-7 text-success"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                    />
                </svg>
            </div>

            <div className="space-y-2">
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
                    You&rsquo;re subscribed
                </h1>

                <p className="text-muted text-xs leading-relaxed">
                    Your Monthly Pass is now active. You have{" "}
                    <strong className="text-foreground">3 story unlock slots</strong>{" "}
                    ready for this month.
                </p>
            </div>

            {/* action links */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                    href={ROUTES.STORIES}
                    className="px-5 py-2.5 rounded-lg bg-accent text-accent-foreground font-semibold hover:bg-accent-hover transition-colors text-xs"
                >
                    Browse Stories
                </Link>
                <Link
                    href={ROUTES.HOME}
                    className="px-5 py-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                >
                    My Library
                </Link>
            </div>
        </div>
    )
}

/**
 * post-subscription success screen wrapped in suspense for cacheComponents.
 *
 * @param {Object} props — page props
 * @param {Promise<{ session_id?: string }>} props.searchParams — async url query params
 * @returns {JSX.Element} subscription confirmation page
 */
export default function SubscribeSuccessPage({ searchParams }) {
    return (
        <EditorialPageView>
            <div className="min-h-[75vh] bg-background flex items-center justify-center px-6">
                <Suspense
                    fallback={
                        <div className="text-sm text-muted">
                            Activating your monthly pass...
                        </div>
                    }
                >
                    <SubscribeSuccessContent searchParams={searchParams} />
                </Suspense>
            </div>
        </EditorialPageView>
    )
}
