/**
 * shared site navigation header — components/layout/site-header.jsx
 *
 * sticky editorial navbar shared across homepage, discovery feeds,
 * reading pages, and creator studio. isolates dynamic session lookup
 * inside a suspense boundary for next.js 16 cacheComponents compatibility.
 */

import { Suspense } from "react"
import Link from "next/link"
import { getSession } from "@/lib/auth/session"
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { logoutAction } from "@/lib/actions/auth/logout-action"
import {
    AUTHOR_ROLES,
    STAFF_ROLES,
    hasAnyRole,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders dynamic authenticated navigation links or guest sign-in actions.
 *
 * @returns {Promise<JSX.Element>} account action links
 */
async function HeaderAccountLinks() {
    const session = await getSession()
    const currentUser = session?.userId ? await getCurrentUser() : null

    if (!currentUser || !session?.userId) {
        return (
            <div className="flex items-center gap-2.5">
                <Link
                    href={ROUTES.LOGIN}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Sign In
                </Link>
                <Link
                    href={ROUTES.SIGNUP}
                    className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                >
                    Get Started
                </Link>
            </div>
        )
    }

    const { roles: liveRoles } = serializeUserRoles(currentUser)
    const isAuthor = hasAnyRole(liveRoles, AUTHOR_ROLES)
    const isStaff = hasAnyRole(liveRoles, STAFF_ROLES)
    const profileHandle = currentUser.username || currentUser._id.toString()

    return (
        <div className="flex items-center gap-2">
            {isAuthor && (
                <Link
                    href={ROUTES.WRITE_BLOG}
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                >
                    Write
                </Link>
            )}

            {isStaff && (
                <Link
                    href={ROUTES.ADMIN_MODERATION}
                    className="rounded-lg border border-warning/30 bg-warning/10 px-2.5 py-1.5 text-xs font-medium text-warning hover:bg-warning/20 transition-colors"
                >
                    Staff
                </Link>
            )}

            <Link
                href={`/profile/${profileHandle}`}
                className="hidden sm:inline-flex rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors max-w-32 truncate"
            >
                {currentUser.name}
            </Link>

            <Link
                href={ROUTES.SETTINGS}
                className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
            >
                Settings
            </Link>

            <form action={logoutAction}>
                <button
                    type="submit"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 transition-colors cursor-pointer"
                >
                    Sign Out
                </button>
            </form>
        </div>
    )
}

/**
 * sticky top header with brand wordmark, primary discovery nav, search, and account slot.
 *
 * @returns {JSX.Element} site header component
 */
export default function SiteHeader() {
    return (
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
                {/* left brand logo & primary discovery navigation */}
                <div className="flex items-center gap-6">
                    <Link
                        href={ROUTES.HOME}
                        className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground hover:text-accent transition-colors"
                    >
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" />
                        <span>StoryBlogs</span>
                    </Link>

                    <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-muted">
                        <Link
                            href={ROUTES.STORIES}
                            className="hover:text-foreground transition-colors"
                        >
                            Stories
                        </Link>
                        <Link
                            href={ROUTES.BLOGS}
                            className="hover:text-foreground transition-colors"
                        >
                            Blogs
                        </Link>
                        <Link
                            href={ROUTES.SUBSCRIBE}
                            className="hover:text-accent transition-colors"
                        >
                            $3.99 Pass
                        </Link>
                    </nav>
                </div>

                {/* compact search form + right account controls */}
                <div className="flex items-center gap-3">
                    <form
                        action={ROUTES.STORIES}
                        method="GET"
                        className="hidden sm:flex items-center"
                    >
                        <input
                            type="search"
                            name="q"
                            placeholder="Search stories..."
                            aria-label="Search stories"
                            className="w-44 lg:w-56 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                        />
                    </form>

                    <Suspense
                        fallback={
                            <div className="h-7 w-28 rounded-lg bg-surface-hover animate-pulse" />
                        }
                    >
                        <HeaderAccountLinks />
                    </Suspense>
                </div>
            </div>
        </header>
    )
}
