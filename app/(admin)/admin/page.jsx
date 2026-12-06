/**
 * operations overview dashboard — app/(admin)/admin/page.jsx
 *
 * central command view for operations staff displaying permission-scoped
 * platform analytics, community user stats, revenue overview, and moderation queues.
 */

import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { requireRole } from "@/lib/auth/permissions"
import {
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getAdminOverviewMetrics } from "@/lib/admin/analytics"
import {
    formatIntegerCount,
    formatShortDate,
    formatUsdCents,
} from "@/lib/utils/format"

export const instant = false

export const metadata = {
    title: "Operations Overview",
    description: "platform governance, analytics, financial summary, and moderation queues.",
}

/**
 * streams live platform overview data scoped to the signed-in staff clearances.
 *
 * @returns {Promise<JSX.Element>} overview dashboard content
 */
async function AdminOverviewContent() {
    await connection()

    const session = await requireRole(STAFF_ROLES)
    const roles = session.roles || []

    const canViewUsers =
        hasPermission(roles, PERMISSIONS.MANAGE_USERS)
        || hasPermission(roles, PERMISSIONS.ASSIGN_ROLES)
        || hasPermission(roles, PERMISSIONS.VIEW_USER_ACCOUNT)
        || hasPermission(roles, PERMISSIONS.BAN_USER)
        || hasPermission(roles, PERMISSIONS.WARN_USER)
        || hasPermission(roles, PERMISSIONS.HANDLE_BAN_APPEALS)
    const canViewFinance = hasPermission(roles, PERMISSIONS.VIEW_PLATFORM_REVENUE)
    const canModerateBlogs =
        hasPermission(roles, PERMISSIONS.SUGGEST_BLOG_EDIT)
        || hasPermission(roles, PERMISSIONS.MODERATE_BLOG_QUEUE)
    const canReviewReports = hasPermission(roles, PERMISSIONS.REVIEW_REPORTED_CONTENT)
    const canModerateComments = hasPermission(roles, PERMISSIONS.MODERATE_COMMENTS)
    const canCurateStories =
        hasPermission(roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)
        || hasPermission(roles, PERMISSIONS.FEATURE_STORY)
    const canManageSeo = hasPermission(roles, PERMISSIONS.MANAGE_PLATFORM_SEO)

    const metrics = await getAdminOverviewMetrics()

    const teamConsoles = [
        canViewUsers && {
            href: ROUTES.ADMIN_USERS,
            title: "Users & Roles",
            description: "Assign roles, grant temp staff access, warn, or manage suspensions.",
            metric: `${formatIntegerCount(metrics.users.total)} users`,
            highlight: metrics.users.banned > 0 ? `${metrics.users.banned} banned` : "Active governance",
        },
        canViewFinance && {
            href: ROUTES.ADMIN_FINANCE,
            title: "Finance & Revenue",
            description: "Audit gross sales, 70/30 writer payouts, monthly passes, and refunds.",
            metric: formatUsdCents(metrics.finance.totalPlatformEarningsCents),
            highlight: `${metrics.finance.activeSubscriptionsCount} active passes`,
        },
        canModerateBlogs && {
            href: ROUTES.ADMIN_MODERATION,
            title: "Moderation Queue",
            description: "Review pending blog submissions, suggest edits, and publish quality posts.",
            metric: `${metrics.moderation.pendingBlogsCount} pending`,
            highlight: `${metrics.moderation.needsRevisionCount} needing revision`,
        },
        canReviewReports && {
            href: ROUTES.ADMIN_REPORTS,
            title: "Report Triage",
            description: "Inspect community flags and enforce warnings, removals, or bans.",
            metric: `${metrics.moderation.openReportsCount} open`,
            highlight: metrics.moderation.flaggedReportsCount > 0
                ? `${metrics.moderation.flaggedReportsCount} auto-flagged`
                : "Queue clear",
        },
        canModerateComments && {
            href: ROUTES.ADMIN_COMMENTS,
            title: "Comment Moderation",
            description: "Review reader-flagged comments across blogs and serialized stories.",
            metric: `${metrics.moderation.flaggedCommentsCount} flagged`,
            highlight: metrics.moderation.flaggedCommentsCount > 0
                ? "Needs review"
                : "Threads clean",
        },
        canCurateStories && {
            href: ROUTES.ADMIN_STORIES,
            title: "Platform & Picks",
            description: "Publish StoryBlogs Originals and spotlight writer stories on discovery.",
            metric: `${metrics.content.stories.featured} picks`,
            highlight: `${metrics.content.stories.platformOriginals} originals`,
        },
        canManageSeo && {
            href: ROUTES.ADMIN_SEO,
            title: "SEO & OpenGraph",
            description: "Configure canonical page metadata, indexing rules, and OG banners.",
            metric: "Public routes",
            highlight: "Sitemap & robots active",
        },
    ].filter(Boolean)

    return (
        <div className="space-y-10">
            {/* top staff role identity bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted font-medium">Active Clearances:</span>
                {roles.map((roleKey) => (
                    <span
                        key={roleKey}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                        }`}
                    >
                        {ROLE_LABELS[roleKey] || roleKey}
                    </span>
                ))}
            </div>

            {/* primary kpi metrics grid */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {canViewUsers ? (
                    <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                            Total Accounts
                        </p>
                        <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                            {formatIntegerCount(metrics.users.total)}
                        </p>
                        <p className="text-xs text-muted">
                            {metrics.users.staff} staff · {metrics.users.warned} warned · {metrics.users.banned} banned
                        </p>
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                            Published Serials
                        </p>
                        <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                            {formatIntegerCount(metrics.content.stories.published)}
                        </p>
                        <p className="text-xs text-muted">
                            {metrics.content.stories.chapters} total chapters · {metrics.content.stories.featured} picks
                        </p>
                    </div>
                )}

                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Platform Readership
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {formatIntegerCount(metrics.content.totalViews)}
                    </p>
                    <p className="text-xs text-muted">
                        {formatIntegerCount(metrics.content.stories.views)} story views · {formatIntegerCount(metrics.content.blogs.views)} blog views
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Moderation &amp; Safety
                    </p>
                    <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                        {metrics.moderation.pendingBlogsCount + metrics.moderation.openReportsCount}
                    </p>
                    <p className="text-xs text-muted">
                        {metrics.moderation.pendingBlogsCount} pending blogs · {metrics.moderation.openReportsCount} open reports
                    </p>
                </div>

                {canViewFinance ? (
                    <div className="rounded-xl border border-accent/25 bg-accent/5 p-5 space-y-2 shadow-2xs">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Platform Run-Rate Revenue
                        </p>
                        <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                            {formatUsdCents(metrics.finance.totalPlatformRunRateCents)}
                        </p>
                        <p className="text-xs text-muted">
                            Net cut {formatUsdCents(metrics.finance.platformPurchaseShareCents)} · MRR {formatUsdCents(metrics.finance.estimatedMrrCents)}
                        </p>
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface p-5 space-y-2 shadow-2xs">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                            Catalog Output
                        </p>
                        <p className="font-serif text-3xl font-semibold text-foreground tabular-nums">
                            {formatIntegerCount(metrics.content.stories.published + metrics.content.blogs.published)}
                        </p>
                        <p className="text-xs text-muted">
                            {metrics.content.stories.published} stories · {metrics.content.blogs.published} published blogs
                        </p>
                    </div>
                )}
            </section>

            {/* operations console cards launcher */}
            <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Operations Consoles
                    </span>
                    <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                        Authorized Tools
                    </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {teamConsoles.map((consoleItem) => (
                        <Link
                            key={consoleItem.href}
                            href={consoleItem.href}
                            className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4 hover:border-accent hover:bg-surface-hover/40 transition-colors group"
                        >
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="font-serif text-lg font-semibold text-foreground group-hover:text-accent transition-colors">
                                        {consoleItem.title}
                                    </h3>
                                    <span className="font-mono text-xs font-semibold text-foreground">
                                        {consoleItem.metric}
                                    </span>
                                </div>
                                <p className="text-xs text-muted leading-relaxed">
                                    {consoleItem.description}
                                </p>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-border text-[11px]">
                                <span className="text-muted">
                                    {consoleItem.highlight}
                                </span>
                                <span className="font-semibold text-accent">
                                    Open →
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            {/* moderation & escalated safety snapshot */}
            {(canModerateBlogs || canReviewReports) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                    {canModerateBlogs && (
                        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
                            <div className="flex items-end justify-between gap-3">
                                <div className="space-y-1">
                                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                                        Editorial Queue
                                    </span>
                                    <h2 className="font-serif text-xl font-semibold text-foreground">
                                        Pending Blog Submissions ({metrics.moderation.pendingBlogsCount})
                                    </h2>
                                </div>
                                <Link
                                    href={ROUTES.ADMIN_MODERATION}
                                    className="text-xs font-semibold text-accent hover:text-accent-hover"
                                >
                                    View All →
                                </Link>
                            </div>

                            {metrics.moderation.pendingBlogs.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                                    No pending articles waiting for editorial review.
                                </div>
                            ) : (
                                <div className="rounded-xl border border-border bg-surface divide-y divide-border">
                                    {metrics.moderation.pendingBlogs.map((blog) => (
                                        <div
                                            key={blog.id}
                                            className="p-4 flex items-center justify-between gap-4"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <p className="font-serif text-base font-medium text-foreground truncate">
                                                    {blog.title}
                                                </p>
                                                <p className="text-xs text-muted">
                                                    By {blog.authorName} · {blog.readTimeMinutes}m · {formatShortDate(blog.createdAt)}
                                                </p>
                                            </div>
                                            <Link
                                                href={`/admin/moderation/${blog.id}`}
                                                className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent transition-colors"
                                            >
                                                Review →
                                            </Link>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    {canReviewReports && (
                        <section className="border-t-2 border-foreground/85 pt-5 space-y-4">
                            <div className="flex items-end justify-between gap-3">
                                <div className="space-y-1">
                                    <span className="text-[11px] font-semibold uppercase tracking-widest text-warning">
                                        Trust &amp; Safety
                                    </span>
                                    <h2 className="font-serif text-xl font-semibold text-foreground">
                                        Flagged Content ({metrics.moderation.flaggedItemsCount})
                                    </h2>
                                </div>
                                <Link
                                    href={ROUTES.ADMIN_REPORTS}
                                    className="text-xs font-semibold text-accent hover:text-accent-hover"
                                >
                                    Triage Queue →
                                </Link>
                            </div>

                            {metrics.moderation.flaggedTargets.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-muted">
                                    No content is currently escalated by reader reports.
                                </div>
                            ) : (
                                <div className="rounded-xl border border-border bg-surface divide-y divide-border">
                                    {metrics.moderation.flaggedTargets.map((target) => (
                                        <div
                                            key={`${target.targetType}-${target.targetId}`}
                                            className="p-4 flex items-center justify-between gap-4"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase border border-destructive/30 bg-destructive/10 text-destructive">
                                                        {target.targetType} · {target.reportCount} reports
                                                    </span>
                                                    <p className="font-medium text-xs text-foreground truncate">
                                                        {target.title}
                                                    </p>
                                                </div>
                                                <p className="text-[11px] text-muted">
                                                    Author: {target.authorName}
                                                </p>
                                            </div>
                                            <Link
                                                href={`/admin/reports/${target.targetType}/${target.targetId}`}
                                                className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent transition-colors"
                                            >
                                                Inspect →
                                            </Link>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}

            {/* role distribution & recent accounts snapshot for user governance teams */}
            {canViewUsers && (
                <section className="border-t-2 border-foreground/85 pt-5 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="space-y-1">
                            <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                                Community &amp; Access
                            </span>
                            <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                                Role Distribution &amp; Recent Members
                            </h2>
                        </div>

                        <Link
                            href={ROUTES.ADMIN_USERS}
                            className="text-xs font-semibold text-accent hover:text-accent-hover"
                        >
                            Manage Users &amp; Roles →
                        </Link>
                    </div>

                    {/* active counts per logical role */}
                    <div className="flex flex-wrap gap-2">
                        {Object.values(ROLES).map((roleKey) => (
                            <Link
                                key={roleKey}
                                href={`${ROUTES.ADMIN_USERS}?role=${roleKey}`}
                                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border hover:opacity-85 transition-opacity ${
                                    ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                                }`}
                            >
                                <span>{ROLE_LABELS[roleKey] || roleKey}</span>
                                <span className="font-mono font-semibold">
                                    {metrics.users.roleCounts[roleKey] || 0}
                                </span>
                            </Link>
                        ))}
                    </div>

                    {/* latest registered accounts */}
                    <div className="rounded-xl border border-border bg-surface overflow-x-auto shadow-2xs">
                        <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-border bg-surface-elevated/60 text-[10px] font-semibold uppercase tracking-wider text-muted">
                                    <th className="py-3 px-4">Member</th>
                                    <th className="py-3 px-3">Email</th>
                                    <th className="py-3 px-3">Primary Role</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-4 text-right">Joined</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {metrics.users.recentUsers.map((member) => (
                                    <tr
                                        key={member.id}
                                        className="hover:bg-surface-hover/50 transition-colors"
                                    >
                                        <td className="py-3 px-4 font-medium text-foreground">
                                            {member.name}
                                            {member.username && (
                                                <span className="block text-[11px] text-muted">
                                                    @{member.username}
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-3 font-mono text-[11px] text-muted">
                                            {member.email}
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${member.primaryRoleBadgeClass}`}>
                                                {member.primaryRoleLabel}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3">
                                            {member.isBanned ? (
                                                <span className="text-destructive font-semibold">
                                                    Banned
                                                </span>
                                            ) : member.warningsCount > 0 ? (
                                                <span className="text-warning font-medium">
                                                    {member.warningsCount} warnings
                                                </span>
                                            ) : (
                                                <span className="text-success">
                                                    Active
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right text-muted">
                                            {formatShortDate(member.createdAt)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    )
}

/**
 * admin overview dashboard entrypoint with suspense boundary.
 *
 * @returns {JSX.Element} operations overview view
 */
export default function AdminRootPage() {
    return (
        <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* operations overview header */}
            <div className="border-t-2 border-foreground/85 pt-4 pb-2 space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                    Operations Control Center
                </span>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                    Platform Overview
                </h1>
                <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                    Monitor user governance, platform readership, monthly pass revenue, writer payouts, and editorial moderation queues.
                </p>
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-muted">
                        Loading platform metrics...
                    </div>
                }
            >
                <AdminOverviewContent />
            </Suspense>
        </div>
    )
}
