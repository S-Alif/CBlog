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
import EditorialPageView from "@/components/layout/editorial-page-view"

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
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 text-center space-y-6 shadow-2xs">
            {/* confirmation icon */}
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
                    Purchase complete
                </h1>

                <p className="text-muted text-xs leading-relaxed">
                    {result.verified
                        ? "Payment confirmed and unlocked in your library."
                        : "Your checkout finished. If your unlock is pending webhook delivery, check your library shortly."}
                </p>
            </div>

            {/* action links */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                    href={targetHref}
                    className="px-5 py-2.5 rounded-lg bg-accent text-accent-foreground font-semibold hover:bg-accent-hover transition-colors text-xs"
                >
                    {targetLabel}
                </Link>
                <Link
                    href={ROUTES.STORIES}
                    className="px-5 py-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                >
                    Browse Stories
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
        <EditorialPageView>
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
        </EditorialPageView>
    )
}
