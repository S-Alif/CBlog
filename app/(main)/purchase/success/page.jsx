/**
 * purchase success page — app/(main)/purchase/success/page.jsx
 *
 * shown after returning from stripe checkout for a story or chapter purchase.
 * verifies the stripe checkout session directly and fulfills pending purchases
 * immediately so local dev works cleanly even without webhook forwarding.
 */

import { Suspense } from "react"
import Link from "next/link"
import { getSession } from "@/lib/auth/session"
import { verifyAndFulfillCheckoutSession } from "@/lib/stripe/fulfillment"
import { ROUTES } from "@/lib/constants/routes"

export const instant = false

export const metadata = {
    title: "Purchase Complete — StoryBlogs",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * verifies stripe checkout completion and displays direct reading links.
 *
 * @param {Object} props — inner props
 * @param {Promise<{ session_id?: string }>} props.searchParams — async url query params
 * @returns {Promise<JSX.Element>} rendered confirmation body
 */
async function PurchaseSuccessContent({ searchParams }) {
    const resolvedSearchParams = await searchParams
    const stripeSessionId = resolvedSearchParams?.session_id
    const activeSession = await getSession()

    const result = await verifyAndFulfillCheckoutSession(
        stripeSessionId,
        activeSession?.userId
    )

    const targetHref = result.story?.slug
        ? result.chapter?.chapterNumber
            ? `/story/${result.story.slug}/chapter/${result.chapter.chapterNumber}`
            : `/story/${result.story.slug}`
        : ROUTES.HOME

    const targetLabel = result.story?.slug
        ? result.chapter?.chapterNumber
            ? `Read Chapter ${result.chapter.chapterNumber}`
            : `Read ${result.story.title}`
        : "Go to My Library"

    return (
        <div className="max-w-md text-center space-y-6">
            {/* confirmation icon */}
            <div className="w-16 h-16 mx-auto rounded-full bg-success/10 border border-success/20 flex items-center justify-center">
                <svg
                    className="w-8 h-8 text-success"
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
                <h1 className="text-2xl font-bold text-foreground">
                    Purchase complete!
                </h1>

                <p className="text-muted text-sm leading-relaxed">
                    {result.verified
                        ? "Payment confirmed and unlocked in your library."
                        : "Your checkout finished. If your unlock is pending webhook delivery, check your library shortly."}
                </p>
            </div>

            {/* action links */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                    href={targetHref}
                    className="px-5 py-2.5 rounded-lg bg-accent text-white font-medium hover:bg-accent-hover transition-colors text-sm"
                >
                    {targetLabel}
                </Link>
                <Link
                    href={ROUTES.HOME}
                    className="px-5 py-2.5 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Back to Home
                </Link>
            </div>
        </div>
    )
}

/**
 * post-purchase confirmation screen wrapped in suspense for cacheComponents.
 *
 * @param {Object} props — page props
 * @param {Promise<{ session_id?: string }>} props.searchParams — async url query params
 * @returns {JSX.Element} confirmation page
 */
export default function PurchaseSuccessPage({ searchParams }) {
    return (
        <div className="min-h-[75vh] bg-background flex items-center justify-center px-6">
            <Suspense
                fallback={
                    <div className="text-sm text-muted">
                        Confirming your purchase with Stripe...
                    </div>
                }
            >
                <PurchaseSuccessContent searchParams={searchParams} />
            </Suspense>
        </div>
    )
}
