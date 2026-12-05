/**
 * writer dashboard ui sections — components/writer/dashboard-sections.jsx
 *
 * modular editorial presentation components for writer performance metrics,
 * story revenue tables, monthly earnings ledger, article pipeline, and sales feed.
 */

import Link from "next/link"
import {
    BLOG_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import { ROUTES } from "@/lib/constants/routes"

const BLOG_STATUS_META = {
    [BLOG_STATUS.PUBLISHED]: {
        label: "Published",
        badgeClass: "border-success/30 bg-success/10 text-success",
    },
    [BLOG_STATUS.APPROVED]: {
        label: "Approved",
        badgeClass: "border-success/30 bg-success/10 text-success",
    },
    [BLOG_STATUS.PENDING]: {
        label: "Pending Review",
        badgeClass: "border-warning/30 bg-warning/10 text-warning",
    },
    [BLOG_STATUS.NEEDS_REVISION]: {
        label: "Needs Revision",
        badgeClass: "border-warning/30 bg-warning/10 text-warning",
    },
    [BLOG_STATUS.DRAFT]: {
        label: "Draft",
        badgeClass: "border-border bg-surface-elevated text-muted",
    },
    [BLOG_STATUS.REJECTED]: {
        label: "Rejected",
        badgeClass: "border-destructive/30 bg-destructive/10 text-destructive",
    },
    [BLOG_STATUS.REMOVED]: {
        label: "Removed",
        badgeClass: "border-destructive/30 bg-destructive/10 text-destructive",
    },
}

const STORY_STATUS_META = {
    [STORY_STATUS.PUBLISHED]: {
        label: "Published",
        badgeClass: "border-success/30 bg-success/10 text-success",
    },
    [STORY_STATUS.DRAFT]: {
        label: "Draft",
        badgeClass: "border-border bg-surface-elevated text-muted",
    },
    [STORY_STATUS.ARCHIVED]: {
        label: "Archived",
        badgeClass: "border-border bg-surface-elevated text-muted",
    },
    [STORY_STATUS.REMOVED]: {
        label: "Removed",
        badgeClass: "border-destructive/30 bg-destructive/10 text-destructive",
    },
}

const BLOG_PIPELINE_ORDER = [
    BLOG_STATUS.PUBLISHED,
    BLOG_STATUS.PENDING,
    BLOG_STATUS.NEEDS_REVISION,
    BLOG_STATUS.DRAFT,
    BLOG_STATUS.REJECTED,
]

/**
 * formats usd cents into readable currency string.
 *
 * @param {number} cents — integer amount in cents
 * @returns {string} formatted dollar amount
 */
function formatUsdCents(cents) {
    const dollars = Number(cents || 0) / 100
    return `$${dollars.toFixed(2)}`
}

/**
 * formats integers with thousands separators.
 *
 * @param {number} countValue — numeric count
 * @returns {string} formatted number string
 */
function formatCount(countValue) {
    return Number(countValue || 0).toLocaleString("en-US")
}

/**
 * converts yyyy-mm key into readable month and year label.
 *
 * @param {string} monthKey — month identifier such as "2026-11"
 * @returns {string} human-readable month label
 */
function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
        return "Unscheduled"
    }

    const [
        yearText,
        monthText,
    ] = monthKey.split("-")
    const dateValue = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1))

    return dateValue.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    })
}

/**
 * formats iso timestamp into compact short date.
 *
 * @param {string|null} isoDate — serialized date string
 * @returns {string} formatted date label
 */
function formatShortDate(isoDate) {
    if (!isoDate) {
        return "—"
    }

    return new Date(isoDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    })
}

/**
 * renders top-level creator metric cards for readership, earnings, unlocks, and quota.
 *
 * @param {Object} props — component props
 * @param {Object} props.overview — combined writer overview counts
 * @param {Object} props.storySummary — story revenue and sales summary
 * @param {Object} props.blogSummary — blog status summary
 * @param {boolean} props.canViewEarnings — whether financial metrics are permitted
 * @returns {JSX.Element} four-column metric grid
 */
export function OverviewKpiGrid({
    overview,
    storySummary,
    blogSummary,
    canViewEarnings,
}) {
    const quota = overview.freePreviewQuota || {
        used: 0,
        total: 2,
    }

    return (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* total readership views */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                    Total Readership
                </p>
                <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                    {formatCount(overview.totalViews)}
                </p>
                <p className="text-xs text-muted">
                    {formatCount(overview.storyViews)} story views · {formatCount(overview.blogViews)} article views
                </p>
            </div>

            {/* net 70% writer earnings or fallback chapter output */}
            {canViewEarnings ? (
                <div className="rounded-xl border border-accent/25 bg-accent/5 p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Net Earnings (70%)
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatUsdCents(storySummary.writerEarningsCents)}
                    </p>
                    <p className="text-xs text-muted">
                        Gross {formatUsdCents(storySummary.grossRevenueCents)} · Platform {formatUsdCents(storySummary.platformShareCents)}
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Serialized Chapters
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatCount(storySummary.totalChapters)}
                    </p>
                    <p className="text-xs text-muted">
                        Across {formatCount(storySummary.totalStories)} stories
                    </p>
                </div>
            )}

            {/* direct purchases + pass slot unlocks */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                    Paid Unlocks &amp; Pass Slots
                </p>
                <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                    {formatCount(storySummary.fulfilledSalesCount + storySummary.totalSlotUnlocks)}
                </p>
                <p className="text-xs text-muted">
                    {storySummary.bundleSalesCount} bundles · {storySummary.chapterSalesCount} chapters · {storySummary.totalSlotUnlocks} pass slots
                </p>
            </div>

            {/* published inventory and free-preview quota */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                    Published Works
                </p>
                <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                    {overview.totalPublishedContent}
                    <span className="text-base font-sans font-normal text-muted">
                        {" "}/ {overview.totalWorks}
                    </span>
                </p>
                <p className="text-xs text-muted">
                    Free Ch. 1 quota: {quota.used}/{quota.total} used · {blogSummary.statusCounts[BLOG_STATUS.PENDING]} pending
                </p>
            </div>
        </section>
    )
}

/**
 * highlights articles needing revision/rejection follow-up or flagged stories.
 *
 * @param {Object} props — component props
 * @param {Array<Object>} props.needsAttentionBlogs — blogs needing revision or moderation action
 * @param {Array<Object>} props.flaggedStories — stories flagged by reader reports
 * @returns {JSX.Element|null} alert panel or null when clear
 */
export function EditorialAttentionBanner({
    needsAttentionBlogs,
    flaggedStories,
}) {
    if (needsAttentionBlogs.length === 0 && flaggedStories.length === 0) {
        return null
    }

    return (
        <section className="rounded-xl border border-warning/35 bg-warning/5 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                    <h2 className="font-serif text-lg font-semibold text-foreground">
                        Editorial &amp; Moderation Attention
                    </h2>
                    <p className="text-xs text-muted">
                        Items below need revisions or are queued for moderator review.
                    </p>
                </div>
            </div>

            <div className="space-y-3">
                {/* revision / rejected / flagged blog notices */}
                {needsAttentionBlogs.map((blog) => {
                    const statusInfo = BLOG_STATUS_META[blog.status] || BLOG_STATUS_META[BLOG_STATUS.DRAFT]

                    return (
                        <div
                            key={blog.id}
                            className="rounded-lg border border-warning/25 bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${statusInfo.badgeClass}`}>
                                        {statusInfo.label}
                                    </span>
                                    {blog.isFlaggedForReview && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-destructive/30 bg-destructive/10 text-destructive">
                                            Flagged ({blog.reportCount} reports)
                                        </span>
                                    )}
                                    <span className="text-sm font-medium text-foreground">
                                        {blog.title}
                                    </span>
                                </div>
                                {blog.revisionNote && (
                                    <p className="text-xs text-warning">
                                        Editor note: {blog.revisionNote}
                                    </p>
                                )}
                            </div>

                            <Link
                                href={`/write/${blog.id}`}
                                className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                Revise Article →
                            </Link>
                        </div>
                    )
                })}

                {/* flagged story notices */}
                {flaggedStories.map((story) => (
                    <div
                        key={story.id}
                        className="rounded-lg border border-destructive/25 bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-destructive/30 bg-destructive/10 text-destructive">
                                    Flagged Story ({story.reportCount} reports)
                                </span>
                                <span className="text-sm font-medium text-foreground">
                                    {story.title}
                                </span>
                            </div>
                            <p className="text-xs text-muted">
                                This story exceeded the reader report threshold and is under review.
                            </p>
                        </div>

                        <Link
                            href={`/write/stories/${story.id}`}
                            className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Manage Story →
                        </Link>
                    </div>
                ))}
            </div>
        </section>
    )
}

/**
 * renders per-story readership, chapter sales, pass slot unlocks, coupon tags, and earnings.
 *
 * @param {Object} props — component props
 * @param {Array<Object>} props.stories — author story performance rows
 * @param {Object} props.summary — aggregate story stats
 * @param {boolean} props.canViewEarnings — whether revenue columns are shown
 * @returns {JSX.Element} story performance table section
 */
export function StoryPerformanceSection({
    stories,
    summary,
    canViewEarnings,
}) {
    return (
        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Serialized Fiction
                    </span>
                    <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                        Story Performance &amp; Revenue
                    </h2>
                </div>

                <div className="flex items-center gap-4 text-xs">
                    {summary.refundedSalesCount > 0 && (
                        <span className="text-muted">
                            {summary.refundedSalesCount} refunded excluded
                        </span>
                    )}
                    <Link
                        href={ROUTES.MY_STORIES}
                        className="font-semibold text-accent hover:text-accent-hover transition-colors"
                    >
                        Manage All Stories →
                    </Link>
                </div>
            </div>

            {stories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center space-y-3">
                    <p className="text-sm text-muted">
                        You have not launched a serialized story yet.
                    </p>
                    <Link
                        href={ROUTES.WRITE_STORY}
                        className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                    >
                        Start a Story
                    </Link>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                    <table className="w-full min-w-[780px] text-left border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                <th className="py-3 px-4">Story &amp; Badges</th>
                                <th className="py-3 px-3 text-right">Chapters</th>
                                <th className="py-3 px-3 text-right">Views</th>
                                <th className="py-3 px-3 text-right">Direct Sales</th>
                                <th className="py-3 px-3 text-right">Pass Slots</th>
                                {canViewEarnings && (
                                    <>
                                        <th className="py-3 px-3 text-right">Gross</th>
                                        <th className="py-3 px-4 text-right">Your Share (70%)</th>
                                    </>
                                )}
                                <th className="py-3 px-4 text-right">Studio</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-xs">
                            {stories.map((story) => {
                                const statusInfo = STORY_STATUS_META[story.status] || STORY_STATUS_META[STORY_STATUS.DRAFT]

                                return (
                                    <tr
                                        key={story.id}
                                        className="hover:bg-surface-hover/50 transition-colors"
                                    >
                                        <td className="py-3.5 px-4 max-w-xs">
                                            <div className="space-y-1.5">
                                                <Link
                                                    href={`/write/stories/${story.id}`}
                                                    className="font-serif text-base font-medium text-foreground hover:text-accent transition-colors block truncate"
                                                >
                                                    {story.title}
                                                </Link>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${statusInfo.badgeClass}`}>
                                                        {statusInfo.label}
                                                    </span>
                                                    {story.isFeatured && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-brass/35 bg-brass-surface text-brass">
                                                            Platform Pick
                                                        </span>
                                                    )}
                                                    {story.isPlatformStory && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-accent/30 bg-accent/10 text-accent">
                                                            Platform Original (0% split)
                                                        </span>
                                                    )}
                                                    {story.isFreePreview && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-success/30 bg-success/10 text-success">
                                                            Free Ch. 1
                                                        </span>
                                                    )}
                                                    {story.coupon && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] border border-border bg-surface-elevated text-foreground-secondary">
                                                            {story.coupon.code} · {story.coupon.discountPercent}% · {story.coupon.redemptionsCount} used
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-3 text-right font-mono text-foreground-secondary tabular-nums">
                                            {story.chaptersCount}
                                        </td>

                                        <td className="py-3.5 px-3 text-right font-mono text-foreground tabular-nums">
                                            {formatCount(story.viewsCount)}
                                        </td>

                                        <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                                            <span className="text-foreground font-medium">
                                                {story.totalDirectSales}
                                            </span>
                                            {story.totalDirectSales > 0 && (
                                                <span className="block text-[10px] text-muted">
                                                    {story.bundleSalesCount}b / {story.chapterSalesCount}c
                                                </span>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-3 text-right font-mono text-foreground-secondary tabular-nums">
                                            {story.slotUnlocksCount}
                                        </td>

                                        {canViewEarnings && (
                                            <>
                                                <td className="py-3.5 px-3 text-right font-mono text-muted tabular-nums">
                                                    {formatUsdCents(story.grossRevenueCents)}
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-mono font-semibold text-foreground tabular-nums">
                                                    {story.isPlatformStory ? (
                                                        <span className="text-muted font-normal">
                                                            $0.00
                                                        </span>
                                                    ) : (
                                                        formatUsdCents(story.writerEarningsCents)
                                                    )}
                                                </td>
                                            </>
                                        )}

                                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                                            {story.status === STORY_STATUS.PUBLISHED && (
                                                <Link
                                                    href={`/story/${story.slug}`}
                                                    className="text-muted hover:text-accent transition-colors"
                                                >
                                                    View
                                                </Link>
                                            )}
                                            <Link
                                                href={`/write/stories/${story.id}`}
                                                className="font-semibold text-accent hover:text-accent-hover transition-colors"
                                            >
                                                Manage
                                            </Link>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

/**
 * renders monthly sales volume and 70/30 writer revenue splits by purchase month.
 *
 * @param {Object} props — component props
 * @param {Array<Object>} props.monthlyRevenue — monthly revenue summary rows
 * @returns {JSX.Element} monthly earnings card
 */
export function MonthlyRevenueSection({ monthlyRevenue }) {
    return (
        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
            <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                    Revenue Ledger
                </span>
                <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                    Monthly Earnings
                </h2>
            </div>

            {monthlyRevenue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                    Completed story and chapter purchases will be grouped by month here.
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                <th className="py-3 px-4">Month</th>
                                <th className="py-3 px-3 text-right">Orders</th>
                                <th className="py-3 px-3 text-right">Gross</th>
                                <th className="py-3 px-4 text-right">Your 70%</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {monthlyRevenue.map((monthEntry) => (
                                <tr
                                    key={monthEntry.month}
                                    className="hover:bg-surface-hover/50 transition-colors"
                                >
                                    <td className="py-3 px-4 font-medium text-foreground">
                                        {formatMonthLabel(monthEntry.month)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-muted tabular-nums">
                                        {monthEntry.salesCount}
                                        <span className="block text-[10px]">
                                            {monthEntry.bundleCount}b / {monthEntry.chapterCount}c
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-muted tabular-nums">
                                        {formatUsdCents(monthEntry.grossCents)}
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono font-semibold text-success tabular-nums">
                                        {formatUsdCents(monthEntry.writerCents)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

/**
 * renders article moderation pipeline summary and recent blog performance rows.
 *
 * @param {Object} props — component props
 * @param {Object} props.blogs — author blog analytics summary
 * @returns {JSX.Element} article status and views card
 */
export function BlogPipelineSection({ blogs }) {
    const visibleBlogs = blogs.rows.slice(0, 8)

    return (
        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
            <div className="flex items-end justify-between gap-3">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Community Essays
                    </span>
                    <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                        Articles &amp; Moderation Status
                    </h2>
                </div>

                <Link
                    href={ROUTES.MY_BLOGS}
                    className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors"
                >
                    All Articles ({blogs.totalCount}) →
                </Link>
            </div>

            {/* workflow status breakdown strip */}
            <div className="flex flex-wrap gap-2">
                {BLOG_PIPELINE_ORDER.map((statusKey) => {
                    const meta = BLOG_STATUS_META[statusKey]
                    const count = blogs.statusCounts[statusKey] || 0

                    return (
                        <span
                            key={statusKey}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${meta.badgeClass}`}
                        >
                            <span>{meta.label}</span>
                            <span className="font-mono font-semibold">{count}</span>
                        </span>
                    )
                })}
            </div>

            {visibleBlogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center space-y-3">
                    <p className="text-xs text-muted">
                        You have not written any articles yet.
                    </p>
                    <Link
                        href={ROUTES.WRITE_BLOG}
                        className="inline-flex items-center rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                    >
                        Write First Article
                    </Link>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface divide-y divide-border shadow-2xs">
                    {visibleBlogs.map((blog) => {
                        const statusInfo = BLOG_STATUS_META[blog.status] || BLOG_STATUS_META[BLOG_STATUS.DRAFT]

                        return (
                            <div
                                key={blog.id}
                                className="p-4 flex items-center justify-between gap-4 hover:bg-surface-hover/50 transition-colors"
                            >
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${statusInfo.badgeClass}`}>
                                            {statusInfo.label}
                                        </span>
                                        <span className="text-[11px] font-mono text-muted">
                                            {formatCount(blog.viewsCount)} views · {blog.readTimeMinutes}m read
                                        </span>
                                    </div>
                                    <Link
                                        href={`/write/${blog.id}`}
                                        className="font-serif text-base font-medium text-foreground hover:text-accent transition-colors block truncate"
                                    >
                                        {blog.title}
                                    </Link>
                                </div>

                                <div className="flex items-center gap-3 shrink-0 text-xs">
                                    {blog.status === BLOG_STATUS.PUBLISHED && (
                                        <Link
                                            href={`/blog/${blog.slug}`}
                                            className="text-muted hover:text-accent transition-colors"
                                        >
                                            View
                                        </Link>
                                    )}
                                    <Link
                                        href={`/write/${blog.id}`}
                                        className="font-semibold text-accent hover:text-accent-hover transition-colors"
                                    >
                                        Edit
                                    </Link>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </section>
    )
}

/**
 * renders recent fulfilled purchase transactions with discount badges and 70% writer share.
 *
 * @param {Object} props — component props
 * @param {Array<Object>} props.transactions — recent fulfilled transaction entries
 * @returns {JSX.Element} sales ledger section
 */
export function RecentSalesLedgerSection({ transactions }) {
    return (
        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
            <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                    Transaction History
                </span>
                <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                    Recent Reader Purchases
                </h2>
            </div>

            {transactions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                    Individual chapter purchases and full-story bundle checkouts will appear here once fulfilled.
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                    <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                        <thead>
                            <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-3">Work Purchased</th>
                                <th className="py-3 px-3">Reader</th>
                                <th className="py-3 px-3">Coupon</th>
                                <th className="py-3 px-3 text-right">Paid</th>
                                <th className="py-3 px-4 text-right">Your Earnings</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {transactions.map((transaction) => (
                                <tr
                                    key={transaction.id}
                                    className="hover:bg-surface-hover/50 transition-colors"
                                >
                                    <td className="py-3 px-4 text-muted whitespace-nowrap">
                                        {formatShortDate(transaction.createdAt)}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="font-medium text-foreground block">
                                            {transaction.storyTitle}
                                        </span>
                                        <span className="text-[11px] text-muted">
                                            {transaction.purchaseType === "story"
                                                ? "Full Story Bundle"
                                                : `Ch. ${transaction.chapterNumber ?? "?"}${transaction.chapterTitle ? ` — ${transaction.chapterTitle}` : ""}`}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-foreground-secondary">
                                        {transaction.buyerName}
                                        {transaction.buyerUsername && (
                                            <span className="block text-[11px] text-muted">
                                                @{transaction.buyerUsername}
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-3 px-3">
                                        {transaction.couponCode ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] border border-brass/35 bg-brass-surface text-brass">
                                                {transaction.couponCode} (-{transaction.discountPercent}%)
                                            </span>
                                        ) : (
                                            <span className="text-muted">—</span>
                                        )}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-muted tabular-nums">
                                        {formatUsdCents(transaction.amountPaidCents)}
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono font-semibold text-foreground tabular-nums">
                                        {transaction.isPlatformStory ? (
                                            <span className="text-muted font-normal">
                                                $0.00
                                            </span>
                                        ) : (
                                            formatUsdCents(transaction.writerShareCents)
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

/**
 * renders subtle loading placeholder while streaming dynamic writer analytics.
 *
 * @returns {JSX.Element} dashboard suspense fallback
 */
export function WriterDashboardSkeleton() {
    return (
        <div className="space-y-8 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    1,
                    2,
                    3,
                    4,
                ].map((itemKey) => (
                    <div
                        key={itemKey}
                        className="h-28 rounded-xl border border-border bg-surface"
                    />
                ))}
            </div>
            <div className="h-56 rounded-xl border border-border bg-surface" />
        </div>
    )
}
