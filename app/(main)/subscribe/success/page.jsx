/**
 * subscription success page — app/(main)/subscribe/success/page.jsx
 *
 * confirmation screen shown after a successful stripe subscription checkout.
 * stripe webhook handles the actual db update asynchronously.
 */

import Link from "next/link"

export const metadata = {
    title: "Subscribed! — StoryBlogs",
}

/**
 * post-subscription success screen.
 * tells the user they're active and where to go next.
 */
export default function SubscribeSuccessPage() {
    return (
        <div className="min-h-screen bg-[var(--background)] flex items-center justify-center px-6">
            <div className="max-w-md text-center">
                {/* success icon */}
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-teal-50 dark:bg-teal-950 flex items-center justify-center">
                    <svg
                        className="w-8 h-8 text-teal-600"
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

                <h1 className="text-2xl font-bold mb-3">You&rsquo;re subscribed!</h1>

                <p className="text-[var(--muted-foreground)] mb-8 text-sm">
                    Your subscription is now active. You have{" "}
                    <strong className="text-[var(--foreground)]">3 story slots</strong>{" "}
                    available this month. Enjoy reading.
                </p>

                {/* action links */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link
                        href="/stories"
                        className="px-5 py-2.5 rounded-lg bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors text-sm"
                    >
                        Browse stories
                    </Link>
                    <Link
                        href="/settings"
                        className="px-5 py-2.5 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--muted)] transition-colors"
                    >
                        Manage subscription
                    </Link>
                </div>
            </div>
        </div>
    )
}
