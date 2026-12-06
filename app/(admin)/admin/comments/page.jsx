/**
 * comment moderation console — app/(admin)/admin/comments/page.jsx
 *
 * moderator and administrator queue for inspecting community-flagged reader
 * comments, viewing hidden items, and executing hide, restore, or remove actions.
 */

import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import {
    PERMISSIONS,
    requirePermission,
} from "@/lib/auth/permissions"
import { ROUTES } from "@/lib/constants/routes"
import { getAdminCommentsQueue } from "@/lib/comment/queries"
import { formatShortDate } from "@/lib/utils/format"
import CommentModerationControls from "@/components/admin/comment-moderation-controls"

export const instant = false

export const metadata = {
    title: "Comment Moderation",
    description: "review flagged comments, hide policy violations, or restore approved discussions.",
}

/**
 * loads comment moderation queue items inside a suspense boundary.
 *
 * @param {Object} props — loader props
 * @param {Promise<{ filter?: string }>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} comment moderation queue content
 */
async function AdminCommentsContent({ searchParams }) {
    await connection()
    await requirePermission(PERMISSIONS.MODERATE_COMMENTS)

    const resolvedParams = await searchParams
    const activeFilter = resolvedParams?.filter || "flagged"
    const queue = await getAdminCommentsQueue(activeFilter)

    const filterTabs = [
        {
            id: "flagged",
            label: "Flagged",
            count: queue.summary.flaggedCount,
        },
        {
            id: "hidden",
            label: "Hidden",
            count: queue.summary.hiddenCount,
        },
        {
            id: "recent",
            label: "All Visible & Hidden",
            count: queue.summary.totalVisibleCount + queue.summary.hiddenCount,
        },
    ]

    return (
        <div className="space-y-6">
            {/* summary metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-warning">
                        Flagged For Review
                    </p>
                    <p className="font-serif text-2xl font-semibold text-foreground tabular-nums">
                        {queue.summary.flaggedCount}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Hidden Comments
                    </p>
                    <p className="font-serif text-2xl font-semibold text-foreground tabular-nums">
                        {queue.summary.hiddenCount}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-success">
                        Visible Discussions
                    </p>
                    <p className="font-serif text-2xl font-semibold text-foreground tabular-nums">
                        {queue.summary.totalVisibleCount}
                    </p>
                </div>
            </div>

            {/* filter tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
                {filterTabs.map((tab) => {
                    const isActive = activeFilter === tab.id
                    return (
                        <Link
                            key={tab.id}
                            href={`${ROUTES.ADMIN_COMMENTS}?filter=${tab.id}`}
                            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                isActive
                                    ? "border-accent/40 bg-accent/10 text-accent font-semibold"
                                    : "border-border bg-surface text-muted hover:text-foreground"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className="font-mono text-[11px]">
                                {tab.count}
                            </span>
                        </Link>
                    )
                })}
            </div>

            {/* comment moderation cards */}
            {queue.comments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center text-xs text-muted">
                    No comments in this filter right now.
                </div>
            ) : (
                <div className="space-y-4">
                    {queue.comments.map((commentItem) => {
                        const targetPath = commentItem.targetSlug
                            ? commentItem.targetType === "blog"
                                ? `/blog/${commentItem.targetSlug}#comments`
                                : `/story/${commentItem.targetSlug}#comments`
                            : null

                        return (
                            <div
                                key={commentItem.id}
                                className="rounded-xl border border-border bg-surface p-5 space-y-3"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span
                                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                                                commentItem.status === "hidden"
                                                    ? "border-warning/35 bg-warning/10 text-warning"
                                                    : "border-success/30 bg-success/10 text-success"
                                            }`}
                                        >
                                            {commentItem.status}
                                        </span>

                                        {commentItem.flagCount > 0 && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase border border-destructive/30 bg-destructive/10 text-destructive">
                                                ⚑ {commentItem.flagCount} {commentItem.flagCount === 1 ? "flag" : "flags"}
                                            </span>
                                        )}

                                        <span className="font-semibold text-foreground">
                                            {commentItem.authorName}
                                        </span>
                                        <span className="font-mono text-[11px] text-muted">
                                            ({commentItem.authorEmail})
                                        </span>
                                        <span className="text-muted">
                                            · {formatShortDate(commentItem.createdAt)}
                                        </span>
                                    </div>

                                    {targetPath && (
                                        <Link
                                            href={targetPath}
                                            className="text-xs font-medium text-accent hover:text-accent-hover transition-colors shrink-0"
                                        >
                                            View on {commentItem.targetType}: {commentItem.targetTitle} ↗
                                        </Link>
                                    )}
                                </div>

                                <p className="text-sm text-foreground-secondary leading-relaxed whitespace-pre-line break-words rounded-lg bg-background border border-border/70 p-3.5">
                                    {commentItem.content}
                                </p>

                                {commentItem.moderationNote && (
                                    <p className="text-xs text-warning">
                                        Moderation note: {commentItem.moderationNote}
                                    </p>
                                )}

                                <CommentModerationControls
                                    commentId={commentItem.id}
                                    status={commentItem.status}
                                    flagCount={commentItem.flagCount}
                                />
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

/**
 * comment moderation console wrapper page.
 *
 * @param {Object} props — page props
 * @param {Promise<{ filter?: string }>} props.searchParams — async url query parameters
 * @returns {JSX.Element} comment moderation page
 */
export default function AdminCommentsPage({ searchParams }) {
    return (
        <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
                <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-warning">
                        Community Safety
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        Comment Moderation Queue
                    </h1>
                    <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                        Review member-flagged comments across blogs and stories, hide abusive replies, or clear verified threads.
                    </p>
                </div>

                <Link
                    href={ROUTES.ADMIN_ROOT}
                    className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors shrink-0"
                >
                    ← Operations Overview
                </Link>
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-muted">
                        Loading comment queue...
                    </div>
                }
            >
                <AdminCommentsContent searchParams={searchParams} />
            </Suspense>
        </div>
    )
}
