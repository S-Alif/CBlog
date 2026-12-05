/**
 * blog moderation queue — app/(admin)/admin/moderation/page.jsx
 *
 * moderation dashboard displaying submissions needing review.
 * allows staff to filter articles by status (pending, revision, rejected, published).
 */

import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import User from "@/lib/db/models/user"
import { PERMISSIONS, requirePermission } from "@/lib/auth/permissions"

export const instant = false

export const metadata = {
    title: "Blog Moderation Queue",
    description: "review and approve article submissions from authors.",
}

/**
 * moderation queue overview page.
 *
 * @param {Object} props — page props
 * @param {Promise<{ status?: string }>} props.searchParams — async url search queries
 * @returns {Promise<JSX.Element>} moderation queue dashboard
 */
export default async function ModerationQueuePage({ searchParams }) {
    await requirePermission(PERMISSIONS.SUGGEST_BLOG_EDIT)
    const resolvedSearchParams = await searchParams
    const activeTab = resolvedSearchParams?.status || "pending"

    await connectToDatabase()

    /* query queue metrics */
    const pendingCount = await Blog.countDocuments({ status: "pending" })
    const revisionCount = await Blog.countDocuments({ status: "needs_revision" })
    const rejectedCount = await Blog.countDocuments({ status: "rejected" })
    const publishedCount = await Blog.countDocuments({ status: "published" })

    /* build query filter based on active tab */
    const filterQuery = {}
    if (activeTab !== "all") {
        filterQuery.status = activeTab
    }

    /* fetch articles matching the filter */
    const submissions = await Blog.find(filterQuery)
        .populate("author", "name username email avatar")
        .sort({ updatedAt: -1 })
        .limit(50)

    /* tab options */
    const tabs = [
        {
            id: "pending",
            label: "Pending Review",
            count: pendingCount,
        },
        {
            id: "needs_revision",
            label: "Needs Revision",
            count: revisionCount,
        },
        {
            id: "rejected",
            label: "Rejected",
            count: rejectedCount,
        },
        {
            id: "published",
            label: "Published",
            count: publishedCount,
        },
        {
            id: "all",
            label: "All Submissions",
            count: pendingCount + revisionCount + rejectedCount + publishedCount,
        },
    ]

    /* badge styles lookup */
    const statusStyles = {
        pending: "bg-warning/10 text-warning border-warning/20",
        needs_revision: "bg-warning/10 text-warning border-warning/20",
        rejected: "bg-destructive/10 text-destructive border-destructive/20",
        published: "bg-success/10 text-success border-success/20",
        draft: "bg-surface border-border text-muted",
    }

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* queue dashboard header */}
            <div className="space-y-1 border-t-2 border-foreground/85 pt-4">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                    Editorial Review
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Article Moderation Queue
                </h1>
                <p className="text-xs text-muted">
                    Screen submitted articles for editorial quality, accuracy, and community standards.
                </p>
            </div>

            {/* metric cards summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-xs text-muted font-medium">
                        Pending Approval
                    </p>
                    <p className="text-2xl font-bold text-warning">
                        {pendingCount}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-xs text-muted font-medium">
                        Revisions Requested
                    </p>
                    <p className="text-2xl font-bold text-foreground">
                        {revisionCount}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-xs text-muted font-medium">
                        Rejected Posts
                    </p>
                    <p className="text-2xl font-bold text-destructive">
                        {rejectedCount}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-xs text-muted font-medium">
                        Live Articles
                    </p>
                    <p className="text-2xl font-bold text-success">
                        {publishedCount}
                    </p>
                </div>
            </div>

            {/* status tab filter bar */}
            <div className="flex flex-wrap items-center border-b border-border pb-2 gap-1.5">
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id
                    return (
                        <Link
                            key={tab.id}
                            href={`/admin/moderation?status=${tab.id}`}
                            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                                isActive
                                    ? "border-accent text-accent font-semibold"
                                    : "border-transparent text-muted hover:text-foreground hover:border-border"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className="rounded-full bg-surface-hover px-1.5 py-0.5 text-[10px] text-muted">
                                {tab.count}
                            </span>
                        </Link>
                    )
                })}
            </div>

            {/* submissions list container */}
            {submissions.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No articles in this queue
                    </p>
                    <p className="text-xs text-muted max-w-sm mx-auto">
                        All submissions in the {activeTab.replace("_", " ")} status have been handled.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {submissions.map((submission) => {
                        const badgeClass = statusStyles[submission.status] || statusStyles.draft

                        return (
                            <div
                                key={submission._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-border-hover transition-colors"
                            >
                                {/* article and author metadata */}
                                <div className="space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase tracking-wider ${badgeClass}`}>
                                            {submission.status.replace("_", " ")}
                                        </span>

                                        <h2 className="text-base font-semibold text-foreground">
                                            {submission.title}
                                        </h2>
                                    </div>

                                    {/* author byline */}
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                                        <span>
                                            By {submission.author?.name || "Unknown Author"}
                                        </span>
                                        <span>•</span>
                                        <span>
                                            Submitted {new Date(submission.updatedAt).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}
                                        </span>
                                        <span>•</span>
                                        <span>
                                            {submission.readTimeMinutes} min read
                                        </span>
                                    </div>

                                    {/* excerpt preview */}
                                    {submission.excerpt && (
                                        <p className="text-xs text-foreground-secondary line-clamp-2">
                                            {submission.excerpt}
                                        </p>
                                    )}
                                </div>

                                {/* review action link */}
                                <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0">
                                    <Link
                                        href={`/admin/moderation/${submission._id.toString()}`}
                                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                                    >
                                        Review Article →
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
