/**
 * user and role governance console — app/(admin)/admin/users/page.jsx
 *
 * administrative and support directory to search accounts, update permanent
 * roles, grant/revoke temporary operations clearances, issue warnings, and lift/enforce bans.
 */

import { Suspense } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { STAFF_ROLES, requireRole } from "@/lib/auth/permissions"
import {
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getAdminUsersDirectory } from "@/lib/admin/analytics"
import { formatShortDate } from "@/lib/utils/format"
import UserGovernanceControls from "@/components/admin/user-governance-controls"

export const instant = false

export const metadata = {
    title: "Users & Role Governance",
    description: "manage platform members, roles, temporary staff grants, warnings, and suspensions.",
}

const STATUS_TABS = [
    {
        id: "all",
        label: "All Users",
    },
    {
        id: "active",
        label: "Active",
    },
    {
        id: "warned",
        label: "Warned",
    },
    {
        id: "banned",
        label: "Suspended",
    },
    {
        id: "temp_staff",
        label: "Temp Clearances",
    },
]

/**
 * builds filtered /admin/users query string cleanly.
 *
 * @param {Object} params — current query values
 * @returns {string} target href path
 */
function buildUsersHref(params) {
    const search = new URLSearchParams()

    if (params.q) search.set("q", params.q)
    if (params.role && params.role !== "all") search.set("role", params.role)
    if (params.status && params.status !== "all") search.set("status", params.status)
    if (params.page && params.page > 1) search.set("page", String(params.page))

    const queryText = search.toString()
    return queryText ? `${ROUTES.ADMIN_USERS}?${queryText}` : ROUTES.ADMIN_USERS
}

/**
 * renders authenticated directory listing and permission-scoped governance panels.
 *
 * @param {Object} props — directory loader props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} rendered user management body
 */
async function UsersDirectoryContent({ searchParams }) {
    await connection()

    const session = await requireRole(STAFF_ROLES)
    const roles = session.roles || []

    const canManageUsers = hasPermission(roles, PERMISSIONS.MANAGE_USERS)
    const canAssignRoles = hasPermission(roles, PERMISSIONS.ASSIGN_ROLES)
    const canViewAccount = hasPermission(roles, PERMISSIONS.VIEW_USER_ACCOUNT)
    const canWarnUsers = hasPermission(roles, PERMISSIONS.WARN_USER)
    const canBanUsers = hasPermission(roles, PERMISSIONS.BAN_USER)
    const canUnbanUsers = canBanUsers || hasPermission(roles, PERMISSIONS.HANDLE_BAN_APPEALS)

    const hasUserConsoleAccess =
        canManageUsers
        || canAssignRoles
        || canViewAccount
        || canWarnUsers
        || canUnbanUsers

    if (!hasUserConsoleAccess) {
        redirect(ROUTES.UNAUTHORIZED)
    }

    const resolvedParams = await searchParams
    const query = resolvedParams?.q || ""
    const roleFilter = resolvedParams?.role || "all"
    const statusFilter = resolvedParams?.status || "all"
    const page = Number(resolvedParams?.page || 1)

    const directory = await getAdminUsersDirectory({
        query,
        roleFilter,
        statusFilter,
        page,
    })

    return (
        <div className="space-y-6">
            {/* directory status counts ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted font-medium">
                        Total Accounts
                    </p>
                    <p className="font-serif text-2xl font-semibold text-foreground tabular-nums">
                        {directory.summary.totalUsers}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted font-medium">
                        Active
                    </p>
                    <p className="font-serif text-2xl font-semibold text-success tabular-nums">
                        {directory.summary.activeUsers}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted font-medium">
                        Warned
                    </p>
                    <p className="font-serif text-2xl font-semibold text-warning tabular-nums">
                        {directory.summary.warnedUsers}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted font-medium">
                        Suspended
                    </p>
                    <p className="font-serif text-2xl font-semibold text-destructive tabular-nums">
                        {directory.summary.bannedUsers}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted font-medium">
                        Temp Clearances
                    </p>
                    <p className="font-serif text-2xl font-semibold text-brass tabular-nums">
                        {directory.summary.tempRoleUsers}
                    </p>
                </div>
            </div>

            {/* search form & status/role filters */}
            <div className="rounded-xl border border-border bg-surface p-4 space-y-4">
                <form
                    action={ROUTES.ADMIN_USERS}
                    method="GET"
                    className="flex flex-col sm:flex-row gap-2.5"
                >
                    <input
                        type="search"
                        name="q"
                        defaultValue={query}
                        placeholder="Search by name, @username, or email..."
                        aria-label="Search users"
                        className="flex-1 rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                    <select
                        name="role"
                        defaultValue={roleFilter}
                        aria-label="Filter by role"
                        className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                    >
                        <option value="all">All Roles</option>
                        {Object.values(ROLES).map((roleKey) => (
                            <option
                                key={roleKey}
                                value={roleKey}
                            >
                                {ROLE_LABELS[roleKey] || roleKey}
                            </option>
                        ))}
                    </select>
                    <input
                        type="hidden"
                        name="status"
                        value={statusFilter}
                    />
                    <button
                        type="submit"
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer"
                    >
                        Filter
                    </button>
                    {(query || roleFilter !== "all" || statusFilter !== "all") && (
                        <Link
                            href={ROUTES.ADMIN_USERS}
                            className="inline-flex items-center justify-center rounded-lg border border-border px-3 py-2 text-xs text-muted hover:text-foreground"
                        >
                            Reset
                        </Link>
                    )}
                </form>

                {/* status filter pills */}
                <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
                    {STATUS_TABS.map((tab) => {
                        const isActive = statusFilter === tab.id
                        return (
                            <Link
                                key={tab.id}
                                href={buildUsersHref({
                                    q: query,
                                    role: roleFilter,
                                    status: tab.id,
                                    page: 1,
                                })}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                    isActive
                                        ? "border-accent/40 bg-accent/10 text-accent font-semibold"
                                        : "border-border bg-background text-muted hover:text-foreground"
                                }`}
                            >
                                {tab.label}
                            </Link>
                        )
                    })}
                </div>
            </div>

            {/* matching results summary */}
            <p className="text-xs text-muted">
                Showing {directory.users.length} of {directory.pagination.totalMatched} matching accounts (page {directory.pagination.currentPage} of {directory.pagination.totalPages}).
            </p>

            {/* user directory list */}
            {directory.users.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center text-xs text-muted">
                    No accounts matched the selected search or filters.
                </div>
            ) : (
                <div className="space-y-4">
                    {directory.users.map((member) => {
                        const isSelf = member.id === session.userId
                        const profileHandle = member.username || member.id

                        return (
                            <div
                                key={member.id}
                                className="rounded-xl border border-border bg-surface p-5 space-y-3"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="space-y-1.5 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Link
                                                href={`/profile/${profileHandle}`}
                                                className="font-serif text-lg font-semibold text-foreground hover:text-accent transition-colors"
                                            >
                                                {member.name}
                                            </Link>

                                            {member.username && (
                                                <span className="text-xs text-muted">
                                                    @{member.username}
                                                </span>
                                            )}

                                            {isSelf && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-accent/30 bg-accent/10 text-accent uppercase">
                                                    You
                                                </span>
                                            )}

                                            {member.isBanned && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-destructive/30 bg-destructive/10 text-destructive uppercase">
                                                    Suspended
                                                </span>
                                            )}

                                            {member.warningsCount > 0 && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-warning/30 bg-warning/10 text-warning uppercase">
                                                    {member.warningsCount} {member.warningsCount === 1 ? "Warning" : "Warnings"}
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-xs font-mono text-muted">
                                            {member.email} · Joined {formatShortDate(member.createdAt)} · {member.isEmailVerified ? "Verified" : "Unverified"}
                                        </p>

                                        {/* permanent and temporary role badges */}
                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                            {member.permanentRoles.map((roleKey) => (
                                                <span
                                                    key={roleKey}
                                                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                                        ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                                                    }`}
                                                >
                                                    {ROLE_LABELS[roleKey] || roleKey}
                                                </span>
                                            ))}

                                            {member.activeTemporaryRoles.map((grant) => (
                                                <span
                                                    key={`temp-${grant.role}`}
                                                    className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-brass/35 bg-brass-surface text-brass"
                                                >
                                                    Temp {grant.label} (exp {formatShortDate(grant.expiresAt)})
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <Link
                                        href={`/profile/${profileHandle}`}
                                        className="shrink-0 text-xs font-medium text-muted hover:text-accent transition-colors"
                                    >
                                        Public Profile ↗
                                    </Link>
                                </div>

                                {/* active suspension reason notice */}
                                {member.isBanned && member.banReason && (
                                    <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                                        Suspension reason: {member.banReason}
                                    </div>
                                )}

                                {/* recent warnings log preview */}
                                {member.recentWarnings.length > 0 && (
                                    <div className="rounded-lg border border-warning/25 bg-warning/5 px-3 py-2 space-y-1 text-xs text-warning">
                                        <p className="font-semibold">
                                            Recent Warning Log:
                                        </p>
                                        {member.recentWarnings.map((noteItem, index) => (
                                            <p
                                                key={`${member.id}-warn-${index}`}
                                                className="text-[11px]"
                                            >
                                                • {noteItem.reason} ({formatShortDate(noteItem.createdAt)})
                                            </p>
                                        ))}
                                    </div>
                                )}

                                {/* interactive role, temp-grant, warning, and ban controls */}
                                <UserGovernanceControls
                                    user={member}
                                    isSelf={isSelf}
                                    canAssignRoles={canAssignRoles}
                                    canWarnUsers={canWarnUsers}
                                    canBanUsers={canBanUsers}
                                    canUnbanUsers={canUnbanUsers}
                                />
                            </div>
                        )
                    })}
                </div>
            )}

            {/* pagination bar */}
            {directory.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                    {directory.pagination.currentPage > 1 ? (
                        <Link
                            href={buildUsersHref({
                                q: query,
                                role: roleFilter,
                                status: statusFilter,
                                page: directory.pagination.currentPage - 1,
                            })}
                            className="rounded-lg border border-border bg-surface px-3.5 py-2 font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            ← Previous Page
                        </Link>
                    ) : (
                        <span />
                    )}

                    <span className="font-mono text-muted">
                        Page {directory.pagination.currentPage} / {directory.pagination.totalPages}
                    </span>

                    {directory.pagination.currentPage < directory.pagination.totalPages ? (
                        <Link
                            href={buildUsersHref({
                                q: query,
                                role: roleFilter,
                                status: statusFilter,
                                page: directory.pagination.currentPage + 1,
                            })}
                            className="rounded-lg border border-border bg-surface px-3.5 py-2 font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Next Page →
                        </Link>
                    ) : (
                        <span />
                    )}
                </div>
            )}
        </div>
    )
}

/**
 * user and role management page wrapped in suspense boundary.
 *
 * @param {Object} props — page props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {JSX.Element} governance console view
 */
export default function AdminUsersPage({ searchParams }) {
    return (
        <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* header summary */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
                <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Access &amp; Compliance
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        Users &amp; Role Governance
                    </h1>
                    <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                        Manage account roles, grant time-boxed temporary operations permissions, log formal policy warnings, and review suspensions.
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
                        Loading user directory...
                    </div>
                }
            >
                <UsersDirectoryContent searchParams={searchParams} />
            </Suspense>
        </div>
    )
}
