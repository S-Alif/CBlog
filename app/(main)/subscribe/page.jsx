/**
 * subscription landing page — app/(main)/subscribe/page.jsx
 *
 * presents the $3.99/month reader pass offer and shows active pass status
 * when the visitor already subscribes.
 */

import { Suspense } from "react"
import Link from "next/link"
import { getSession } from "@/lib/auth/session"
import connectToDatabase from "@/lib/db/connect"
import Subscription from "@/lib/db/models/subscription"
import SubscribeButton from "@/components/subscription/subscribe-button"
import EditorialPageView from "@/components/layout/editorial-page-view"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"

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
 * @param {string|null} userId — authenticated user id
 * @returns {Promise<Object|null>} subscription summary or null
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
 * displays active monthly pass summary and remaining story slots.
 *
 * @param {Object} props — component props
 * @param {Object} props.subscription — serialized subscription summary
 * @returns {JSX.Element} active pass panel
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
        <div className="space-y-4 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success/10 border border-success/25 text-success text-xs font-semibold">
                <span>✓ Active Monthly Pass</span>
            </div>

            <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                    {Math.max(0, 3 - (subscription.slotsUsed || 0))} of 3 story slots remaining
                </p>
                {endsAt && (
                    <p className="text-xs text-muted">
                        {subscription.cancelAtPeriodEnd ? "Ends " : "Renews "}
                        {endsAt}
                    </p>
                )}
            </div>

            <div className="flex flex-col gap-2">
                <Link
                    href={ROUTES.STORIES}
                    className="block w-full text-center px-4 py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:bg-accent-hover transition-colors"
                >
                    Browse Stories to Unlock →
                </Link>
                <Link
                    href={ROUTES.HOME}
                    className="block w-full text-center px-4 py-2 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Open My Library
                </Link>
            </div>
        </div>
    )
}

/**
 * loads subscription status cleanly inside suspense.
 *
 * @param {Object} props — inner props
 * @returns {Promise<JSX.Element>} membership page body
 */
async function SubscribeContent() {
    const session = await getSession()
    const userId = session?.userId || null
    const subscription = await getUserSubscription(userId)

    return (
        <div className="w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-12 text-foreground">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-10 items-start">
                {/* membership hero & folio card */}
                <section className="xl:col-span-6 space-y-8">
                    <div className="space-y-4">
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-widest border border-brass/30 bg-brass-surface text-brass">
                            Monthly Reader Pass
                        </span>

                        <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.1]">
                            Read More Serialized Fiction.
                        </h1>

                        <p className="text-sm sm:text-base text-muted max-w-xl leading-relaxed">
                            Get 3 story unlock slots every month for{" "}
                            <strong className="text-foreground">$3.99/mo</strong>.
                            Cancel anytime with zero lock-in.
                        </p>
                    </div>

                    {/* pricing card */}
                    <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-left shadow-2xs space-y-6">
                        <div className="flex items-baseline justify-between border-b border-border pb-5">
                            <div>
                                <span className="font-serif text-5xl font-semibold text-foreground">
                                    $3.99
                                </span>
                                <span className="text-xs text-muted ml-2">
                                    / month
                                </span>
                            </div>
                            <span className="text-[11px] font-mono text-muted">
                                3 slots / cycle
                            </span>
                        </div>

                        <ul className="space-y-3 text-xs text-foreground-secondary">
                            {[
                                "3 story unlock slots every billing cycle",
                                "Short stories (up to 3 chapters) unlock in full",
                                "Long stories unlock 3 chapters per slot",
                                "Instant access inside your reader library",
                                "Cancel anytime with no penalties",
                            ].map((feature) => (
                                <li
                                    key={feature}
                                    className="flex items-start gap-2.5"
                                >
                                    <span className="text-accent font-bold">✓</span>
                                    <span>{feature}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="pt-2">
                            {subscription ? (
                                <ActiveSubscriptionState subscription={subscription} />
                            ) : (
                                <SubscribeButton isLoggedIn={Boolean(userId)} />
                            )}
                        </div>
                    </div>

                    <p className="text-xs text-muted">
                        Less than Medium ($5/mo), Wattpad ($5.99/mo), or Kindle Unlimited ($11.99/mo).
                    </p>
                </section>

                {/* faq editorial section */}
                <section className="xl:col-span-6 space-y-6">
                    <div className="border-t-2 border-foreground/85 pt-4">
                        <h2 className="font-serif text-2xl font-semibold text-foreground">
                            Common Questions
                        </h2>
                    </div>

                    <div className="space-y-3">
                    {[
                        {
                            q: "How do story slots work?",
                            a: "Each month you receive 3 story slots. Short stories (3 chapters or fewer) unlock completely with one slot; longer serials unlock the next 3 unread paid chapters.",
                        },
                        {
                            q: "Do unused slots roll over?",
                            a: "No. Slots refresh cleanly to 3 at the start of every billing period.",
                        },
                        {
                            q: "Can I still purchase books permanently?",
                            a: "Yes. Full-story bundle purchases carry a 15% discount and support writer coupons while keeping your subscription slots free for new discoveries.",
                        },
                        {
                            q: "Are StoryBlogs Originals included in the pass?",
                            a: "Originals offer free opening previews; supporting chapters and full access require a direct purchase.",
                        },
                    ].map((item) => (
                        <div
                            key={item.q}
                            className="rounded-xl border border-border bg-surface p-5 space-y-1.5"
                        >
                            <p className="text-sm font-semibold text-foreground">
                                {item.q}
                            </p>
                            <p className="text-xs text-muted leading-relaxed">
                                {item.a}
                            </p>
                        </div>
                    ))}
                    </div>
                </section>
            </div>
        </div>
    )
}

/**
 * subscribe page entrypoint wrapped in suspense for cacheComponents compatibility.
 *
 * @returns {JSX.Element} subscribe view
 */
export default function SubscribePage() {
    return (
        <EditorialPageView>
            <div className="w-full">
                <Suspense
                    fallback={
                        <div className="min-h-[75vh] flex items-center justify-center text-sm text-muted">
                            Loading membership plans...
                        </div>
                    }
                >
                    <SubscribeContent />
                </Suspense>
            </div>
        </EditorialPageView>
    )
}
