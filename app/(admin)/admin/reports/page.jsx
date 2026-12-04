/**
 * reported content dashboard — app/(admin)/admin/reports/page.jsx
 *
 * staff triage dashboard listing reported blogs and stories grouped by target.
 * highlights auto-flagged content (>= 5 unique reports) for priority review.
 */

import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Report from "@/lib/db/models/report"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import User from "@/lib/db/models/user"
import { PERMISSIONS, requirePermission } from "@/lib/auth/permissions"
import { REPORT_ESCALATION_THRESHOLD } from "@/lib/constants/report"

export const instant = false

export const metadata = {
    title: "Reported Content Queue",
    description: "review community reports and moderate flagged articles or stories.",
}

/**
 * aggregated report queue view for moderators, editors, and admins.
 *
 * @param {Object} props — page props
 * @param {Promise<{ status?: string }>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} reports triage dashboard
 */
export default async function ReportsQueuePage({ searchParams }) {
    await requirePermission(PERMISSIONS.REVIEW_REPORTED_CONTENT)
    const resolvedSearchParams = await searchParams
    const activeTab = resolvedSearchParams?.status || "flagged"

    await connectToDatabase()

    /* aggregate reports grouped by target content item */
    const groupedReports = await Report.aggregate([
        {
            $sort: { createdAt: -1 },
        },
        {
            $group: {
                _id: {
                    targetType: "$targetType",
                    targetId: "$targetId",
                },
                totalReports: { $sum: 1 },
                openReports: {
                    $sum: {
                        $cond: [{ $in: ["$status", ["pending", "flagged"]] }, 1, 0],
                    },
                },
                flaggedReports: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "flagged"] }, 1, 0],
                    },
                },
                dismissedReports: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "dismissed"] }, 1, 0],
                    },
                },
                actionedReports: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "actioned"] }, 1, 0],
                    },
                },
                reasons: { $addToSet: "$reason" },
                latestReportAt: { $first: "$createdAt" },
            },
        },
        {
            $sort: {
                flaggedReports: -1,
                openReports: -1,
                latestReportAt: -1,
            },
        },
    ])

    /* batch fetch referenced blogs and stories */
    const blogIds = groupedReports
        .filter((item) => item._id.targetType === "blog")
        .map((item) => item._id.targetId)
    const storyIds = groupedReports
        .filter((item) => item._id.targetType === "story")
        .map((item) => item._id.targetId)

    const [blogs, stories] = await Promise.all([
        Blog.find({ _id: { $in: blogIds } })
            .select("title slug status author reportCount isFlaggedForReview")
            .populate("author", "name username warningsCount isBanned")
            .lean(),
        Story.find({ _id: { $in: storyIds } })
            .select("title slug status author reportCount isFlaggedForReview")
            .populate("author", "name username warningsCount isBanned")
            .lean(),
    ])

    const targetMap = new Map()
    blogs.forEach((blog) => targetMap.set(`blog:${blog._id.toString()}`, blog))
    stories.forEach((story) => targetMap.set(`story:${story._id.toString()}`, story))

    /* normalize queue rows with effective state */
    const normalizedItems = groupedReports.map((group) => {
        const key = `${group._id.targetType}:${group._id.targetId.toString()}`
        const targetDoc = targetMap.get(key)

        let queueState = "dismissed"
        if (group.flaggedReports > 0 || group.openReports >= REPORT_ESCALATION_THRESHOLD) {
            queueState = "flagged"
        } else if (group.openReports > 0) {
            queueState = "pending"
        } else if (group.actionedReports > 0) {
            queueState = "actioned"
        }

        return {
            targetType: group._id.targetType,
            targetId: group._id.targetId.toString(),
            title: targetDoc?.title || "Removed / Unavailable Content",
            contentStatus: targetDoc?.status || "unknown",
            authorName: targetDoc?.author?.name || "Unknown Author",
            authorBanned: Boolean(targetDoc?.author?.isBanned),
            openReports: group.openReports,
            totalReports: group.totalReports,
            reasons: group.reasons,
            latestReportAt: group.latestReportAt,
            queueState,
        }
    })

    const flaggedCount = normalizedItems.filter((item) => item.queueState === "flagged").length
    const pendingCount = normalizedItems.filter((item) => item.queueState === "pending").length
    const actionedCount = normalizedItems.filter((item) => item.queueState === "actioned").length
    const dismissedCount = normalizedItems.filter((item) => item.queueState === "dismissed").length

    const filteredItems = activeTab === "all"
        ? normalizedItems
        : normalizedItems.filter((item) => item.queueState === activeTab)

    const tabs = [
        {
            id: "flagged",
            label: `Auto-Flagged (≥${REPORT_ESCALATION_THRESHOLD})`,
            count: flaggedCount,
        },
        {
            id: "pending",
            label: "Monitored",
            count: pendingCount,
        },
        {
            id: "actioned",
            label: "Actioned",
            count: actionedCount,
        },
        {
            id: "dismissed",
            label: "Dismissed",
            count: dismissedCount,
        },
        {
            id: "all",
            label: "All Reports",
            count: normalizedItems.length,
        },
    ]

    const badgeStyles = {
        flagged: "bg-destructive/10 text-destructive border-destructive/20",
        pending: "bg-warning/10 text-warning border-warning/20",
        actioned: "bg-accent/10 text-accent border-accent/20",
        dismissed: "bg-success/10 text-success border-success/20",
    }

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* header section */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-destructive">
                        Trust &amp; Safety
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        Reported Content Queue
                    </h1>
                    <p className="text-xs text-muted">
                        Content reaching {REPORT_ESCALATION_THRESHOLD}+ unique reports escalates automatically for review.
                    </p>
                </div>
            </div>

            {/* metrics overview cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Auto-Flagged Priority
                    </span>
                    <p className="text-2xl font-bold text-destructive">
                        {flaggedCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Below Threshold
                    </span>
                    <p className="text-2xl font-bold text-warning">
                        {pendingCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Actioned
                    </span>
                    <p className="text-2xl font-bold text-accent">
                        {actionedCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Dismissed
                    </span>
                    <p className="text-2xl font-bold text-success">
                        {dismissedCount}
                    </p>
                </div>
            </div>

            {/* queue filter tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id
                    return (
                        <Link
                            key={tab.id}
                            href={`/admin/reports?status=${tab.id}`}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                isActive
                                    ? "bg-accent text-accent-foreground"
                                    : "text-muted hover:text-foreground hover:bg-surface"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                isActive
                                    ? "bg-white/20 text-white"
                                    : "bg-surface-hover text-muted"
                            }`}>
                                {tab.count}
                            </span>
                        </Link>
                    )
                })}
            </div>

            {/* reported targets table */}
            {filteredItems.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No reported items in &ldquo;{activeTab}&rdquo;
                    </p>
                    <p className="text-xs text-muted">
                        When readers flag content, items will appear here for review.
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                    {filteredItems.map((item) => {
                        const badgeClass = badgeStyles[item.queueState] || badgeStyles.pending

                        return (
                            <div
                                key={`${item.targetType}:${item.targetId}`}
                                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-surface-hover/50 transition-colors"
                            >
                                <div className="space-y-1.5 max-w-2xl">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border border-border bg-surface-hover text-foreground uppercase">
                                            {item.targetType}
                                        </span>

                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase tracking-wider ${badgeClass}`}>
                                            {item.queueState}
                                        </span>

                                        <span className="text-xs font-bold text-foreground">
                                            {item.openReports > 0
                                                ? `${item.openReports} open reports`
                                                : `${item.totalReports} total reports`}
                                        </span>

                                        {item.authorBanned && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-destructive/10 text-destructive border border-destructive/20 uppercase">
                                                Author Banned
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-base font-semibold text-foreground line-clamp-1">
                                        {item.title}
                                    </h3>

                                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                                        <span>by {item.authorName}</span>
                                        <span>•</span>
                                        <span>Reasons: {item.reasons.join(", ")}</span>
                                        <span>•</span>
                                        <span>
                                            Latest{" "}
                                            {new Date(item.latestReportAt).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                    <Link
                                        href={`/admin/reports/${item.targetType}/${item.targetId}`}
                                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                                    >
                                        Review Reports →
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
