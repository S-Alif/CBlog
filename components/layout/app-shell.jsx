/**
 * unified editorial application shell — components/layout/app-shell.jsx
 *
 * provides persistent left sidebar on desktop, slim top utility bar with search
 * and account actions, mobile floating dock with left "more" drawer, accessible
 * skip landmark, and editorial footer across public, writer, and operations routes.
 */

import { Suspense } from "react"
import Link from "next/link"
import AppNavigationClient from "@/components/layout/app-navigation-client"
import NavIcon from "@/components/layout/nav-icons"
import SiteFooter from "@/components/layout/site-footer"
import ThemeToggle from "@/components/layout/theme-toggle"
import TopBarNotificationBell from "@/components/notification/top-bar-notification-bell"
import {
    DISCOVER_NAV_ITEMS,
    getNavigationContext,
} from "@/lib/navigation/nav-context"
import { ROUTES } from "@/lib/constants/routes"

/**
 * server loader resolving active user role navigation within suspense boundary.
 *
 * @param {Object} props — loader props
 * @param {string} props.mode — layout shell mode ("public" or "admin")
 * @returns {Promise<JSX.Element>} hydrated client navigation wrapper
 */
async function SidebarAndDockLoader({ mode }) {
    const navContext = await getNavigationContext()

    return (
        <AppNavigationClient
            navContext={navContext}
            mode={mode}
        />
    )
}

/**
 * non-blocking navigation fallback keeping desktop sidebar width and mobile dock stable.
 *
 * @param {Object} props — fallback props
 * @param {string} props.mode — layout shell mode ("public" or "admin")
 * @returns {JSX.Element} static sidebar and dock placeholder
 */
function SidebarAndDockFallback({ mode }) {
    const isOperationsView = mode === "admin"

    return (
        <>
            <aside
                aria-hidden="true"
                className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-border bg-surface"
            >
                <div className="h-14 px-4 border-b border-border flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground font-serif text-base font-bold">
                        S
                    </span>
                    <div>
                        <span className="font-serif text-lg font-semibold tracking-tight text-foreground block leading-tight">
                            StoryBlogs
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted block leading-tight">
                            {isOperationsView ? "Operations Hub" : "Editorial & Fiction"}
                        </span>
                    </div>
                </div>

                <div className="flex-1 px-3 py-4 space-y-6">
                    <div className="space-y-1">
                        <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
                            Discover
                        </p>
                        {DISCOVER_NAV_ITEMS.map((item) => (
                            <Link
                                key={item.id}
                                href={item.href}
                                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-xs text-foreground-secondary hover:bg-surface-hover transition-colors"
                            >
                                <NavIcon
                                    name={item.icon}
                                    className="h-4 w-4 text-muted"
                                />
                                <span>{item.label}</span>
                            </Link>
                        ))}
                    </div>
                </div>

                <div className="border-t border-border p-3">
                    <div className="h-12 rounded-xl bg-surface-elevated animate-pulse" />
                </div>
            </aside>

            <div
                aria-hidden="true"
                className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-auto max-w-[calc(100vw-1.5rem)]"
            >
                <div className="rounded-full border border-border/90 bg-surface/92 backdrop-blur-xl shadow-2xl px-2 py-1.5 inline-flex items-center gap-1.5">
                    {[
                        1,
                        2,
                        3,
                        4,
                        5,
                    ].map((slotKey) => (
                        <div
                            key={slotKey}
                            className="h-11 w-11 rounded-full bg-surface-elevated/80 animate-pulse"
                        />
                    ))}
                </div>
            </div>
        </>
    )
}

/**
 * renders authenticated profile/studio shortcuts or guest auth buttons in top bar.
 *
 * @returns {Promise<JSX.Element>} compact top-bar account actions
 */
async function TopBarAccountControls() {
    const navContext = await getNavigationContext()

    if (!navContext.isAuthenticated || !navContext.user) {
        return (
            <div className="flex items-center gap-2">
                <Link
                    href={ROUTES.LOGIN}
                    className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Sign In
                </Link>
                <Link
                    href={ROUTES.SIGNUP}
                    className="hidden sm:inline-flex rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                    Start Writing
                </Link>
            </div>
        )
    }

    const { user, studioLinks, operationsLinks } = navContext
    const quickStudioLink = studioLinks[0] || null
    const quickAdminLink = operationsLinks[0] || null

    return (
        <div className="flex items-center gap-2">
            {quickStudioLink && (
                <Link
                    href={quickStudioLink.href}
                    className="hidden sm:inline-flex lg:hidden items-center gap-1.5 rounded-xl border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/15 transition-colors"
                >
                    <NavIcon
                        name={quickStudioLink.icon}
                        className="h-3.5 w-3.5"
                    />
                    <span>{quickStudioLink.dockLabel}</span>
                </Link>
            )}

            {quickAdminLink && (
                <Link
                    href={quickAdminLink.href}
                    className="hidden sm:inline-flex lg:hidden items-center gap-1.5 rounded-xl border border-brass/35 bg-brass-surface px-2.5 py-1.5 text-xs font-semibold text-brass hover:opacity-90 transition-opacity"
                >
                    <span>Staff</span>
                </Link>
            )}

            <TopBarNotificationBell initialUnreadCount={navContext.unreadNotificationsCount} />

            <Link
                href={user.profileHref}
                aria-label={`Open profile for ${user.name}`}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-border-hover hover:bg-surface-hover transition-colors max-w-44"
            >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface-elevated text-[11px] font-serif font-bold text-accent shrink-0">
                    {user.name?.[0]?.toUpperCase() || "U"}
                </span>
                <span className="truncate hidden sm:inline">
                    {user.name}
                </span>
            </Link>
        </div>
    )
}

/**
 * application shell wrapping all primary reading, profile, writer studio, and staff routes.
 *
 * @param {Object} props — shell props
 * @param {React.ReactNode} props.children — active route content
 * @param {string} [props.mode="public"] — navigation context mode ("public" or "admin")
 * @param {boolean} [props.showFooter=true] — whether to render the global editorial footer
 * @returns {JSX.Element} unified sidebar + top bar + main content + mobile dock shell
 */
export default function AppShell({
    children,
    mode = "public",
    showFooter = true,
}) {
    return (
        <div className="min-h-screen flex bg-background text-foreground">
            {/* keyboard skip-to-content accessibility link */}
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-accent-foreground focus:shadow-lg"
            >
                Skip to main content
            </a>

            {/* desktop left sidebar + mobile floating dock & left menu drawer */}
            <Suspense fallback={<SidebarAndDockFallback mode={mode} />}>
                <SidebarAndDockLoader mode={mode} />
            </Suspense>

            {/* right workspace column */}
            <div className="flex-1 min-w-0 flex flex-col">
                {/* sticky utility header bar */}
                <header
                    style={mode === "admin" ? undefined : { viewTransitionName: "site-topbar" }}
                    className="sticky top-0 z-30 h-14 border-b border-border bg-background/92 backdrop-blur-md"
                >
                    <div className="h-full w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
                        {/* mobile brand mark & desktop/tablet search */}
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            <Link
                                href={ROUTES.HOME}
                                className="lg:hidden flex items-center gap-2 shrink-0"
                            >
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground font-serif text-sm font-bold shadow-xs">
                                    S
                                </span>
                                <span className="font-serif text-lg font-semibold tracking-tight text-foreground">
                                    StoryBlogs
                                </span>
                            </Link>

                            <form
                                action={ROUTES.STORIES}
                                method="GET"
                                className="hidden sm:flex items-center relative w-full max-w-md"
                            >
                                <label
                                    htmlFor="topbar-catalog-search"
                                    className="sr-only"
                                >
                                    Search serialized stories, articles, or genres
                                </label>
                                <span className="absolute left-3 text-muted pointer-events-none">
                                    <NavIcon
                                        name="search"
                                        className="h-3.5 w-3.5"
                                    />
                                </span>
                                <input
                                    id="topbar-catalog-search"
                                    type="search"
                                    name="q"
                                    placeholder="Search stories, genres, or keywords..."
                                    className="w-full rounded-xl border border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                                />
                            </form>
                        </div>

                        {/* right utility controls */}
                        <div className="flex items-center gap-2 shrink-0">
                            <ThemeToggle />

                            <Suspense fallback={<div className="h-8 w-24 rounded-xl bg-surface-elevated animate-pulse" />}>
                                <TopBarAccountControls />
                            </Suspense>
                        </div>
                    </div>
                </header>

                {/* main landmark with mobile dock clearance */}
                <main
                    id="main-content"
                    tabIndex={-1}
                    className={showFooter ? "flex-1 focus:outline-none" : "flex-1 pb-24 lg:pb-8 focus:outline-none"}
                >
                    {children}
                </main>

                {showFooter && <SiteFooter />}
            </div>
        </div>
    )
}
