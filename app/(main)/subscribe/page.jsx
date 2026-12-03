/**
 * subscription landing page — app/(main)/subscribe/page.jsx
 *
 * shows the $3.99/month subscription offer and handles sign up.
 * checks if the visitor already has an active subscription.
 */

import { Suspense } from "react"
import { redirect } from "next/navigation"
import Link from "next/link"
import { getSession } from "@/lib/auth/session"
import connectToDatabase from "@/lib/db/connect"
import Subscription from "@/lib/db/models/subscription"
import SubscribeButton from "@/components/subscription/subscribe-button"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"

/* prevents caching — reads session cookie */
export const instant = false

/**
 * loads admin-configured seo and opengraph metadata for subscription page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.SUBSCRIBE)
}

/**
 * fetches the user's current subscription state.
 *
 * @param {string} userId
 * @returns {Promise<Object|null>} subscription doc or null
 */
async function getUserSubscription(userId) {
    if (!userId) return null

    await connectToDatabase()

    const subscription = await Subscription.findOne({
        user: userId,
        status: { $in: ["active", "trialing", "past_due"] },
    }).lean()

    return subscription
        ? {
              status: subscription.status,
              slotsUsed: subscription.slotsUsedThisPeriod,
              currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() || null,
              cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          }
        : null
}

/**
 * subscription page content with active state awareness.
 *
 * @param {{ userId: string|null }} params
 */
async function SubscribeContent({ userId }) {
    const subscription = await getUserSubscription(userId)

    return (
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
            {/* hero section */}
            <section className="max-w-3xl mx-auto px-6 py-20 text-center">
                <span className="inline-block mb-4 px-3 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                    Monthly Subscription
                </span>

                <h1 className="text-4xl font-bold mb-4 tracking-tight">
                    Read More. Pay Less.
                </h1>

                <p className="text-lg text-[var(--muted-foreground)] mb-10 max-w-xl mx-auto">
                    Get access to 3 stories per month for just{" "}
                    <strong className="text-[var(--foreground)]">$3.99</strong>.
                    Cancel anytime. No lock-in.
                </p>

                {/* pricing card */}
                <div className="inline-block w-full max-w-sm border border-[var(--border)] rounded-2xl p-8 text-left shadow-sm bg-[var(--card)]">
                    {/* price display */}
                    <div className="mb-6">
                        <span className="text-5xl font-bold">$3.99</span>
                        <span className="text-[var(--muted-foreground)] ml-2">/ month</span>
                    </div>

                    {/* feature list */}
                    <ul className="space-y-3 mb-8 text-sm">
                        {[
                            "3 story slots per month",
                            "Short stories (≤3 chapters) — full story per slot",
                            "Long stories — 3 chapters per slot",
                            "Instant access after payment",
                            "Cancel anytime — no penalties",
                        ].map((feature) => (
                            <li key={feature} className="flex items-start gap-2">
                                {/* checkmark icon */}
                                <svg
                                    className="w-4 h-4 text-teal-600 mt-0.5 shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M5 13l4 4L19 7"
                                    />
                                </svg>
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>

                    {/* cta — changes based on subscription state */}
                    {subscription ? (
                        <ActiveSubscriptionState subscription={subscription} />
                    ) : (
                        <SubscribeButton isLoggedIn={Boolean(userId)} />
                    )}
                </div>

                {/* comparison note */}
                <p className="mt-6 text-xs text-[var(--muted-foreground)]">
                    Cheaper than{" "}
                    <span className="line-through">Medium ($5)</span>,{" "}
                    <span className="line-through">Wattpad ($5.99)</span>, and{" "}
                    <span className="line-through">Kindle Unlimited ($11.99)</span>
                </p>
            </section>

            {/* faq section */}
            <section className="max-w-2xl mx-auto px-6 pb-20">
                <h2 className="text-xl font-semibold mb-6 text-center">Common Questions</h2>

                <div className="space-y-5">
                    {[
                        {
                            q: "How do story slots work?",
                            a: "Each month you get 3 story slots. Use a slot on any story — short stories (3 chapters or fewer) unlock the whole thing. Longer stories unlock your next 3 unread chapters.",
                        },
                        {
                            q: "Do unused slots carry over?",
                            a: "No. Slots reset every billing cycle. This keeps the price low for everyone.",
                        },
                        {
                            q: "Can I still buy stories outright?",
                            a: "Yes. Purchasing a story removes it from your slot queue — freeing up that slot for another story.",
                        },
                        {
                            q: "Do platform-owned stories work with the subscription?",
                            a: "Platform stories require a purchase — the subscription only gives a preview of platform-owned content.",
                        },
                    ].map((item) => (
                        <div
                            key={item.q}
                            className="border border-[var(--border)] rounded-lg p-5"
                        >
                            <p className="font-medium mb-1">{item.q}</p>
                            <p className="text-sm text-[var(--muted-foreground)]">{item.a}</p>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    )
}

/**
 * shows current subscription status to already-subscribed users.
 *
 * @param {{ subscription: Object }} props
 */
function ActiveSubscriptionState({ subscription }) {
    const endsAt = subscription.currentPeriodEnd
        ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
          })
        : null

    return (
        <div className="text-center">
            {/* already subscribed badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 text-sm font-medium mb-4">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                    />
                </svg>
                You&rsquo;re subscribed
            </div>

            <p className="text-sm text-[var(--muted-foreground)] mb-1">
                {subscription.slotsUsed} of 3 slots used this month
            </p>

            {subscription.cancelAtPeriodEnd && endsAt && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
                    Cancels {endsAt}
                </p>
            )}

            <Link
                href="/settings"
                className="block w-full text-center px-4 py-2 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors"
            >
                Manage subscription
            </Link>
        </div>
    )
}

/**
 * subscribe page — reads session and renders subscription state.
 */
export default async function SubscribePage() {
    const session = await getSession()

    return (
        <Suspense fallback={<div className="min-h-screen" />}>
            <SubscribeContent userId={session?.userId || null} />
        </Suspense>
    )
}
