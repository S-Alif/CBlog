/**
 * staff hub layout — app/(admin)/admin/layout.jsx
 *
 * layout wrapper for operations staff pages.
 * verifies live staff role clearance and shows navigation tabs by permission.
 */

import Link from "next/link"
import ThemeToggle from "@/components/layout/theme-toggle"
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
            <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-6 overflow-x-auto">
                        {/* staff brand title */}
                        <Link
                            href={ROUTES.ADMIN_MODERATION}
                            className="flex items-center gap-2 shrink-0"
                        >
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-accent text-accent-foreground font-serif text-sm font-bold">
                                S
                            </span>
                            <span className="font-serif text-base font-semibold tracking-tight text-foreground">
                                Operations
                            </span>
                        </Link>

                        {/* permission-gated navigation tabs */}
                        <nav className="flex items-center gap-5 text-xs font-medium whitespace-nowrap">
                            {canModerateBlogs && (
                                <Link
                                    href={ROUTES.ADMIN_MODERATION}
                                    className="text-muted hover:text-accent transition-colors"
                                >
                                    Moderation
                                </Link>
                            )}
                            {canReviewReports && (
                                <Link
                                    href={ROUTES.ADMIN_REPORTS}
                                    className="text-muted hover:text-accent transition-colors"
                                >
                                    Reports
                                </Link>
                            )}
                            {canCurateStories && (
                                <Link
                                    href={ROUTES.ADMIN_STORIES}
                                    className="text-muted hover:text-accent transition-colors"
                                >
                                    Platform &amp; Picks
                                </Link>
                            )}
                            {canManageSeo && (
                                <Link
                                    href={ROUTES.ADMIN_SEO}
                                    className="text-muted hover:text-accent transition-colors"
                                >
                                    SEO &amp; Meta
                                </Link>
                            )}
                        </nav>
                    </div>

                    {/* staff user profile summary, theme toggle & exit */}
                    <div className="flex items-center gap-3 shrink-0">
                        <ThemeToggle />

                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted hidden md:inline">
                                {currentUser?.name || "Staff Member"}
                            </span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase tracking-wider ${currentBadge}`}>
                                {ROLE_LABELS[primaryRole] || primaryRole}
                            </span>
                        </div>

                        {/* return to main site */}
                        <Link
                            href={ROUTES.HOME}
                            className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Public Site ↗
                        </Link>
                    </div>
                </div>
            </header>

            {/* main page content */}
            <main className="flex-1">
                {children}
            </main>
        </div>
    )
}
