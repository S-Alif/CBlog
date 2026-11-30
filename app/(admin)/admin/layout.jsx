/**
 * staff hub layout — app/(admin)/admin/layout.jsx
 *
 * layout wrapper for staff management pages (admin, moderator, editor).
 * enforces staff role clearance and provides staff navigation bar.
 */

import Link from "next/link"
import { requireRole, getCurrentUser } from "@/lib/auth/permissions"

export const instant = false

/**
 * staff hub layout component.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — child routes
 * @returns {Promise<JSX.Element>} staff layout
 */
export default async function AdminLayout({ children }) {
    const session = await requireRole(["admin", "moderator", "editor"])
    const currentUser = await getCurrentUser()

    /* role badge styling lookup */
    const roleBadges = {
        admin: "bg-destructive/10 text-destructive border-destructive/20",
        moderator: "bg-warning/10 text-warning border-warning/20",
        editor: "bg-accent/10 text-accent border-accent/20",
    }

    const currentBadge = roleBadges[session.role] || roleBadges.editor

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

                    {/* navigation tabs */}
                    <nav className="flex items-center gap-4 text-xs font-medium">
                        <Link
                            href="/admin/moderation"
                            className="text-foreground hover:text-accent transition-colors"
                        >
                            Blog Moderation
                        </Link>
                        <Link
                            href="/admin/reports"
                            className="text-foreground hover:text-accent transition-colors"
                        >
                            Reported Content
                        </Link>
                    </nav>
                </div>

                {/* staff user profile summary & exit */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-muted hidden sm:inline">
                            {currentUser?.name || "Staff Member"}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border uppercase tracking-wider ${currentBadge}`}>
                            {session.role}
                        </span>
                    </div>

                    {/* return to main site */}
                    <Link
                        href="/"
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
