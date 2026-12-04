/**
 * shared site navigation header — components/layout/site-header.jsx
 *
 * sticky editorial masthead shared across homepage, discovery feeds,
 * reading pages, and creator studio. includes theme toggle and suspense-isolated
 * account menu for next.js 16 cacheComponents compatibility.
 */

import { Suspense } from "react"
import Link from "next/link"
import ThemeToggle from "@/components/layout/theme-toggle"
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
            <div className="flex items-center gap-2">
                <Link
                    href={ROUTES.LOGIN}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Sign In
                </Link>
                <Link
                    href={ROUTES.SIGNUP}
                    className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                    Start Writing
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
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                    Write
                </Link>
            )}

            {isStaff && (
                <Link
                    href={ROUTES.ADMIN_MODERATION}
                    className="rounded-lg border border-brass/35 bg-brass-surface px-2.5 py-1.5 text-xs font-semibold text-brass hover:opacity-90 transition-opacity"
                >
                    Staff
                </Link>
            )}

            <Link
                href={`/profile/${profileHandle}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-border-hover hover:bg-surface-hover transition-colors max-w-36 truncate"
            >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface-elevated text-[10px] font-bold text-accent shrink-0">
                    {currentUser.name?.[0]?.toUpperCase() || "U"}
                </span>
                <span className="truncate">{currentUser.name}</span>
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
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
                >
                    Sign Out
                </button>
            </form>
        </div>
    )
}

/**
 * sticky editorial masthead with brand mark, primary nav, search bar, theme toggle, and user menu.
 *
 * @returns {JSX.Element} site header component
 */
export default function SiteHeader() {
    return (
        <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-md">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
                {/* left editorial brand masthead & primary nav */}
                <div className="flex items-center gap-7">
                    <Link
                        href={ROUTES.HOME}
                        className="flex items-center gap-2.5 group"
                    >
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground font-serif text-base font-bold shadow-xs">
                            S
                        </span>
                        <span className="font-serif text-xl font-semibold tracking-tight text-foreground group-hover:text-accent transition-colors">
                            StoryBlogs
                        </span>
                    </Link>

                    <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted">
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
                            className="inline-flex items-center gap-1.5 text-brass hover:opacity-85 transition-opacity font-semibold"
                        >
                            <span>Monthly Pass</span>
                        </Link>
                    </nav>
                </div>

                {/* right search bar, theme toggle & account actions */}
                <div className="flex items-center gap-2.5">
                    <form
                        action={ROUTES.STORIES}
                        method="GET"
                        className="hidden sm:flex items-center relative"
                    >
                        <svg
                            className="h-3.5 w-3.5 text-muted absolute left-3 pointer-events-none"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                        >
                            <circle
                                cx="11"
                                cy="11"
                                r="7"
                            />
                            <path
                                strokeLinecap="round"
                                d="M20 20l-3.5-3.5"
                            />
                        </svg>
                        <input
                            type="search"
                            name="q"
                            placeholder="Search stories..."
                            aria-label="Search stories"
                            className="w-40 lg:w-56 rounded-lg border border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                        />
                    </form>

                    <ThemeToggle />

                    <Suspense
                        fallback={
                            <div className="h-8 w-28 rounded-lg bg-surface-elevated animate-pulse" />
                        }
                    >
                        <HeaderAccountLinks />
                    </Suspense>
                </div>
            </div>
        </header>
    )
}
