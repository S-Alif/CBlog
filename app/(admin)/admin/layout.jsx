/**
 * staff hub layout — app/(admin)/admin/layout.jsx
 *
 * layout wrapper for operations staff pages.
 * verifies live staff role clearance and shows navigation tabs by permission.
 */

import Link from "next/link"
import { requireRole, getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import {
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    STAFF_ROLES,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"

export const instant = false

export const metadata = {
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * staff hub layout component.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — child routes
 * @returns {Promise<JSX.Element>} staff layout
 */
export default async function AdminLayout({ children }) {
    const session = await requireRole(STAFF_ROLES)
    const currentUser = await getCurrentUser()
    const { roles: liveRoles, primaryRole } = currentUser
        ? serializeUserRoles(currentUser)
        : {
            roles: session.roles,
            primaryRole: session.role,
        }

    const currentBadge = ROLE_BADGE_STYLES[primaryRole] || ROLE_BADGE_STYLES.editor
    const canModerateBlogs =
        hasPermission(liveRoles, PERMISSIONS.SUGGEST_BLOG_EDIT) ||
        hasPermission(liveRoles, PERMISSIONS.MODERATE_BLOG_QUEUE)
    const canReviewReports = hasPermission(liveRoles, PERMISSIONS.REVIEW_REPORTED_CONTENT)
    const canCurateStories =
        hasPermission(liveRoles, PERMISSIONS.PUBLISH_PLATFORM_STORY) ||
        hasPermission(liveRoles, PERMISSIONS.FEATURE_STORY)
    const canManageSeo = hasPermission(liveRoles, PERMISSIONS.MANAGE_PLATFORM_SEO)

    return (
        <div className="min-h-screen flex flex-col bg-background text-foreground">
            {/* staff top navigation bar */}
            <header className="border-b border-border bg-surface px-4 sm:px-8 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-6">
                    {/* staff brand title */}
                    <div className="flex items-center gap-2.5">
                        <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                        <span className="font-bold text-sm tracking-tight text-foreground">
                            StoryBlogs Staff Hub
                        </span>
                    </div>

                    {/* permission-gated navigation tabs */}
                    <nav className="flex items-center gap-4 text-xs font-medium">
                        {canModerateBlogs && (
                            <Link
                                href={ROUTES.ADMIN_MODERATION}
                                className="text-foreground hover:text-accent transition-colors"
                            >
                                Blog Moderation
                            </Link>
                        )}
                        {canReviewReports && (
                            <Link
                                href={ROUTES.ADMIN_REPORTS}
                                className="text-foreground hover:text-accent transition-colors"
                            >
                                Reported Content
                            </Link>
                        )}
                        {canCurateStories && (
                            <Link
                                href={ROUTES.ADMIN_STORIES}
                                className="text-foreground hover:text-accent transition-colors"
                            >
                                Platform & Picks
                            </Link>
                        )}
                        {canManageSeo && (
                            <Link
                                href={ROUTES.ADMIN_SEO}
                                className="text-foreground hover:text-accent transition-colors"
                            >
                                SEO &amp; Meta
                            </Link>
                        )}
                    </nav>
                </div>

                {/* staff user profile summary & exit */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-muted hidden sm:inline">
                            {currentUser?.name || "Staff Member"}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border uppercase tracking-wider ${currentBadge}`}>
                            {ROLE_LABELS[primaryRole] || primaryRole}
                        </span>
                    </div>

                    {/* return to main site */}
                    <Link
                        href={ROUTES.HOME}
                        className="text-xs text-muted hover:text-foreground transition-colors border-l border-border pl-4"
                    >
                        Exit to Site ↗
                    </Link>
                </div>
            </header>

            {/* main page content */}
            <main className="flex-1">
                {children}
            </main>
        </div>
    )
}
