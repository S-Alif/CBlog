/**
 * purchased library section — components/story/purchased-library-section.jsx
 *
 * shared server component displaying a reader's active monthly subscription
 * pass status alongside unlocked full stories, single-chapter purchases, and pass slot unlocks.
 */

import Link from "next/link"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders active pass summary plus unlocked stories and chapters owned by a user.
 *
 * @param {Object} props — component props
 * @param {Object} props.library — normalized library summary from getUserLibrary
 * @param {string} [props.emptyMessage] — optional message when no stories are unlocked
 * @returns {JSX.Element} purchased library grid
 */
export default function PurchasedLibrarySection({
    library,
    emptyMessage = "You have not purchased or unlocked any stories yet.",
}) {
    const subscription = library?.subscription || null
    const storyPurchases = library?.storyPurchases || []
    const chapterPurchases = library?.chapterPurchases || []
    const subscriptionSlots = library?.subscriptionSlots || []
    const totalUnlockedCount = library?.totalUnlockedCount || 0

    const formattedPeriodEnd = subscription?.currentPeriodEnd
        ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        })
        : null

    return (
        <div className="space-y-4">
            {/* active monthly pass banner */}
            {subscription && (
                <div className="rounded-xl border border-success/30 bg-success/5 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-success/30 bg-success/10 text-success">
                                Monthly Pass {subscription.status}
                            </span>
                            <span className="text-xs font-semibold text-foreground">
                                {subscription.slotsRemaining} of {subscription.slotsLimit} story slots available
                            </span>
                        </div>
                        <p className="text-xs text-muted">
                            {subscription.cancelAtPeriodEnd && formattedPeriodEnd
                                ? `Cancels on ${formattedPeriodEnd}. `
                                : formattedPeriodEnd
                                    ? `Renews ${formattedPeriodEnd}. `
                                    : ""}
                            Open any writer story to spend a slot and unlock chapters immediately.
                        </p>
                    </div>

                    <Link
                        href={ROUTES.SUBSCRIBE}
                        className="shrink-0 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                    >
                        Pass Details →
                    </Link>
                </div>
            )}

            {totalUnlockedCount === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                    {emptyMessage}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* full-story bundle purchases */}
                    {storyPurchases.map((purchase) => (
                        <div
                            key={purchase._id.toString()}
                            className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-success/30 bg-success/10 text-success">
                                        Full Story Owned
                                    </span>
                                    <span className="text-[11px] text-muted">
                                        ${(Number(purchase.amountPaid || 0) / 100).toFixed(2)}
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    <Link
                                        href={`/story/${purchase.story.slug}`}
                                        className="hover:text-accent transition-colors"
                                    >
                                        {purchase.story.title}
                                    </Link>
                                </h3>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
                                <span className="text-muted">
                                    {purchase.story.chaptersCount || 0} chapters unlocked
                                </span>
                                <Link
                                    href={`/story/${purchase.story.slug}/chapter/1`}
                                    className="font-medium text-accent hover:text-accent-hover transition-colors"
                                >
                                    Read Now →
                                </Link>
                            </div>
                        </div>
                    ))}

                    {/* single-chapter purchases */}
                    {chapterPurchases.map((purchase) => (
                        <div
                            key={purchase._id.toString()}
                            className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-accent/30 bg-accent/10 text-accent">
                                        Chapter {purchase.chapter.chapterNumber} Owned
                                    </span>
                                    <span className="text-[11px] text-muted">
                                        ${(Number(purchase.amountPaid || 0) / 100).toFixed(2)}
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    <Link
                                        href={`/story/${purchase.story.slug}/chapter/${purchase.chapter.chapterNumber}`}
                                        className="hover:text-accent transition-colors"
                                    >
                                        {purchase.story.title}
                                    </Link>
                                </h3>
                                <p className="text-xs text-muted">
                                    Chapter {purchase.chapter.chapterNumber}: {purchase.chapter.title}
                                </p>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
                                <Link
                                    href={`/story/${purchase.story.slug}`}
                                    className="text-muted hover:text-foreground transition-colors"
                                >
                                    Story Overview
                                </Link>
                                <Link
                                    href={`/story/${purchase.story.slug}/chapter/${purchase.chapter.chapterNumber}`}
                                    className="font-medium text-accent hover:text-accent-hover transition-colors"
                                >
                                    Open Chapter →
                                </Link>
                            </div>
                        </div>
                    ))}

                    {/* active subscription slot unlocks */}
                    {subscriptionSlots.map((slotEntry) => {
                        const targetChapter = slotEntry.chaptersUnlocked?.[0] || 1
                        const chaptersSummary = slotEntry.chaptersUnlocked?.length
                            ? `Chapters ${slotEntry.chaptersUnlocked.join(", ")}`
                            : "All chapters unlocked"

                        return (
                            <div
                                key={slotEntry._id?.toString() || slotEntry.story._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3"
                            >
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-warning/30 bg-warning/10 text-warning">
                                            Monthly Pass Slot
                                        </span>
                                        <span className="text-[11px] text-muted">
                                            {chaptersSummary}
                                        </span>
                                    </div>
                                    <h3 className="text-base font-bold text-foreground">
                                        <Link
                                            href={`/story/${slotEntry.story.slug}`}
                                            className="hover:text-accent transition-colors"
                                        >
                                            {slotEntry.story.title}
                                        </Link>
                                    </h3>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
                                    <span className="text-muted">
                                        Unlocked via $3.99/mo pass
                                    </span>
                                    <Link
                                        href={`/story/${slotEntry.story.slug}/chapter/${targetChapter}`}
                                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                                    >
                                        Continue Reading →
                                    </Link>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
