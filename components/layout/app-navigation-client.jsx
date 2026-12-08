/**
 * unified navigation client shell — components/layout/app-navigation-client.jsx
 *
 * renders the persistent desktop left sidebar, mobile bottom floating dock,
 * and slide-over left drawer sidebar with full keyboard and aria accessibility.
 */

"use client"

import {
    useEffect,
    useRef,
    useState,
} from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import NavIcon from "@/components/layout/nav-icons"
import ThemeToggle from "@/components/layout/theme-toggle"
import { NOTIFICATIONS_UPDATED_EVENT } from "@/components/notification/notification-events"
import { logoutAction } from "@/lib/actions/auth/logout-action"
import { ROUTES } from "@/lib/constants/routes"

const STATIC_STUDIO_SEGMENTS = new Set([
    "dashboard",
    "my-blogs",
    "my-stories",
    "stories",
])

/**
 * determines whether a navigation item matches the active route pathname.
 *
 * @param {Object} item — navigation link configuration
 * @param {string} pathname — current next.js pathname
 * @returns {boolean} true if link should highlight as active
 */
function isNavItemActive(item, pathname) {
    if (!pathname || !item?.href) {
        return false
    }

    if (item.id === "my-stories") {
        return (
            pathname === ROUTES.MY_STORIES
            || (pathname.startsWith("/write/stories/") && pathname !== ROUTES.WRITE_STORY)
        )
    }

    if (item.id === "my-blogs") {
        if (pathname === ROUTES.MY_BLOGS) {
            return true
        }

        if (pathname.startsWith("/write/")) {
            const subSegment = pathname.slice("/write/".length).split("/")[0]
            return Boolean(subSegment && !STATIC_STUDIO_SEGMENTS.has(subSegment))
        }

        return false
    }

    if (item.matchExact) {
        return pathname === item.href
    }

    if (item.matchPrefix && pathname.startsWith(item.matchPrefix)) {
        return true
    }

    return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

/**
 * computes the primary quick items shown in the mobile floating dock alongside the "more" trigger.
 *
 * @param {Object} params — dock derivation inputs
 * @param {string} params.pathname — current route pathname
 * @param {Array<Object>} params.discoverLinks — public discovery nav items
 * @param {Array<Object>} params.studioLinks — writer studio nav items
 * @param {Array<Object>} params.operationsLinks — staff hub nav items
 * @returns {Array<Object>} up to four dock link items
 */
function buildMobileDockItems({
    pathname,
    discoverLinks,
    studioLinks,
    operationsLinks,
}) {
    const homeItem = discoverLinks.find((item) => item.id === "home")
    const storiesItem = discoverLinks.find((item) => item.id === "stories")
    const blogsItem = discoverLinks.find((item) => item.id === "blogs")
    const passItem = discoverLinks.find((item) => item.id === "subscribe")
    const notificationsItem = discoverLinks.find((item) => item.id === "notifications")

    if (!notificationsItem) {
        return [
            homeItem,
            storiesItem,
            blogsItem,
            passItem,
        ]
            .filter(Boolean)
            .slice(0, 4)
    }

    const inOperationsArea = pathname?.startsWith("/admin") && operationsLinks.length > 0

    if (inOperationsArea) {
        return [
            homeItem,
            operationsLinks[0],
            notificationsItem,
            studioLinks[0] || operationsLinks[1] || storiesItem,
        ]
            .filter(Boolean)
            .slice(0, 4)
    }

    if (studioLinks.length === 0 && operationsLinks.length === 0) {
        return [
            homeItem,
            storiesItem,
            blogsItem,
            notificationsItem,
        ]
            .filter(Boolean)
            .slice(0, 4)
    }

    return [
        homeItem,
        storiesItem,
        notificationsItem,
        studioLinks[0] || operationsLinks[0],
    ]
        .filter(Boolean)
        .slice(0, 4)
}

/**
 * renders a labeled vertical group of sidebar navigation links.
 *
 * @param {Object} props — section props
 * @param {string} props.title — accessible group heading
 * @param {Array<Object>} props.items — navigation links inside group
 * @param {string} props.pathname — current active pathname
 * @param {number} [props.unreadNotificationsCount=0] — active unread notification total
 * @param {Function} [props.onNavigate] — optional callback fired on link click
 * @returns {JSX.Element|null} sidebar section or null when empty
 */
function NavSectionGroup({
    title,
    items,
    pathname,
    unreadNotificationsCount = 0,
    onNavigate,
}) {
    if (!items || items.length === 0) {
        return null
    }

    const unreadBadgeLabel = unreadNotificationsCount > 99
        ? "99+"
        : String(unreadNotificationsCount)

    return (
        <nav
            aria-label={title}
            className="space-y-1"
        >
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
                {title}
            </p>
            <ul className="space-y-0.5">
                {items.map((item) => {
                    const active = isNavItemActive(item, pathname)
                    const activeClasses = active
                        ? "bg-accent/10 text-accent font-semibold border-accent/25 shadow-2xs"
                        : "text-foreground-secondary hover:bg-surface-hover hover:text-foreground border-transparent"
                    const showUnreadBadge = item.id === "notifications" && unreadNotificationsCount > 0

                    return (
                        <li key={item.id}>
                            <Link
                                href={item.href}
                                onClick={onNavigate}
                                aria-current={active ? "page" : undefined}
                                aria-label={showUnreadBadge ? `${item.label} (${unreadNotificationsCount} unread)` : undefined}
                                className={`flex items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2.5 text-xs transition-colors min-h-[40px] ${activeClasses}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <NavIcon
                                        name={item.icon}
                                        className={active ? "h-4 w-4 text-accent" : "h-4 w-4 text-muted"}
                                    />
                                    <span className="truncate">{item.label}</span>
                                </span>

                                {showUnreadBadge ? (
                                    <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-accent-foreground">
                                        {unreadBadgeLabel}
                                    </span>
                                ) : item.badge ? (
                                    <span className="shrink-0 rounded-md border border-brass/35 bg-brass-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brass">
                                        {item.badge}
                                    </span>
                                ) : null}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

/**
 * renders shared sidebar masthead, menu groups, and account footer for desktop and mobile drawer.
 *
 * @param {Object} props — sidebar body props
 * @param {Object} props.navContext — resolved navigation context from server
 * @param {string} props.mode — active shell context ("public" or "admin")
 * @param {string} props.pathname — current next.js pathname
 * @param {number} [props.unreadNotificationsCount=0] — active unread notification count
 * @param {boolean} [props.inDrawer=false] — true when rendered inside mobile slide-over drawer
 * @param {Function} [props.onCloseDrawer] — callback closing the mobile drawer
 * @param {Object} [props.closeButtonRef] — ref attached to mobile drawer close button
 * @returns {JSX.Element} full vertical navigation sidebar body
 */
function SidebarPanelContent({
    navContext,
    mode,
    pathname,
    unreadNotificationsCount = 0,
    inDrawer = false,
    onCloseDrawer,
    closeButtonRef,
}) {
    const { user, discoverLinks, studioLinks, operationsLinks } = navContext
    const isOperationsView = mode === "admin" || pathname?.startsWith("/admin")
    const isProfileActive = Boolean(
        user?.profileHref && pathname?.startsWith(user.profileHref)
    )
    const isSettingsActive = pathname === ROUTES.SETTINGS

    return (
        <div className="flex h-full flex-col">
            {/* brand masthead & mobile drawer close action */}
            <div className="h-14 px-4 border-b border-border flex items-center justify-between gap-3 shrink-0">
                <Link
                    href={ROUTES.HOME}
                    onClick={onCloseDrawer}
                    className="flex items-center gap-2.5 group min-w-0"
                >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground font-serif text-base font-bold shadow-xs shrink-0">
                        S
                    </span>
                    <div className="min-w-0">
                        <span className="font-serif text-lg font-semibold tracking-tight text-foreground group-hover:text-accent transition-colors block leading-tight">
                            StoryBlogs
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted block leading-tight">
                            {isOperationsView ? "Operations Hub" : "Editorial & Fiction"}
                        </span>
                    </div>
                </Link>

                {inDrawer && (
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onCloseDrawer}
                        aria-label="Close navigation menu"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                        <NavIcon
                            name="close"
                            className="h-4 w-4"
                        />
                    </button>
                )}
            </div>

            {/* mobile drawer search input */}
            {inDrawer && (
                <div className="px-3 pt-3 pb-1 shrink-0">
                    <form
                        action={ROUTES.STORIES}
                        method="GET"
                        onSubmit={onCloseDrawer}
                        className="relative flex items-center"
                    >
                        <label
                            htmlFor="drawer-search-input"
                            className="sr-only"
                        >
                            Search serialized stories and genres
                        </label>
                        <span className="absolute left-3 text-muted pointer-events-none">
                            <NavIcon
                                name="search"
                                className="h-3.5 w-3.5"
                            />
                        </span>
                        <input
                            id="drawer-search-input"
                            type="search"
                            name="q"
                            placeholder="Search stories..."
                            className="w-full rounded-xl border border-border bg-background pl-8 pr-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                        />
                    </form>
                </div>
            )}

            {/* scrollable navigation groups */}
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
                <NavSectionGroup
                    title="Discover"
                    items={discoverLinks}
                    pathname={pathname}
                    unreadNotificationsCount={unreadNotificationsCount}
                    onNavigate={onCloseDrawer}
                />

                <NavSectionGroup
                    title="Creator Studio"
                    items={studioLinks}
                    pathname={pathname}
                    onNavigate={onCloseDrawer}
                />

                <NavSectionGroup
                    title="Operations"
                    items={operationsLinks}
                    pathname={pathname}
                    onNavigate={onCloseDrawer}
                />
            </div>

            {/* pinned bottom user account, settings, and theme footer */}
            <div className="border-t border-border p-3 space-y-2.5 bg-surface-elevated/45 shrink-0">
                {user ? (
                    <>
                        <Link
                            href={user.profileHref}
                            onClick={onCloseDrawer}
                            aria-current={isProfileActive ? "page" : undefined}
                            className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-colors ${isProfileActive ? "border-accent/35 bg-accent/10" : "border-border bg-background hover:border-border-hover hover:bg-surface-hover"}`}
                        >
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated border border-border text-xs font-serif font-bold text-accent shrink-0">
                                {user.name?.[0]?.toUpperCase() || "U"}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-foreground truncate">
                                    {user.name}
                                </p>
                                <span className={`inline-flex items-center mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium border ${user.primaryRoleBadgeClass}`}>
                                    {user.primaryRoleLabel}
                                </span>
                            </div>
                        </Link>

                        <div className="flex items-center gap-1.5">
                            <Link
                                href={ROUTES.SETTINGS}
                                onClick={onCloseDrawer}
                                aria-current={isSettingsActive ? "page" : undefined}
                                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors min-h-[38px] ${isSettingsActive ? "border-accent/35 bg-accent/10 text-accent font-semibold" : "border-border bg-background text-foreground-secondary hover:text-foreground hover:bg-surface-hover"}`}
                            >
                                <NavIcon
                                    name="settings"
                                    className="h-3.5 w-3.5"
                                />
                                <span>Settings</span>
                            </Link>

                            <ThemeToggle />

                            <form action={logoutAction}>
                                <button
                                    type="submit"
                                    aria-label="Sign out"
                                    title="Sign out"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-border bg-background text-muted hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
                                >
                                    <NavIcon
                                        name="logout"
                                        className="h-3.5 w-3.5"
                                    />
                                </button>
                            </form>
                        </div>
                    </>
                ) : (
                    <div className="space-y-2">
                        <div className="flex items-center gap-2">
                            <Link
                                href={ROUTES.LOGIN}
                                onClick={onCloseDrawer}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors min-h-[38px]"
                            >
                                <NavIcon
                                    name="login"
                                    className="h-3.5 w-3.5"
                                />
                                <span>Sign In</span>
                            </Link>
                            <ThemeToggle />
                        </div>
                        <Link
                            href={ROUTES.SIGNUP}
                            onClick={onCloseDrawer}
                            className="w-full inline-flex items-center justify-center rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs min-h-[38px]"
                        >
                            Start Writing Free
                        </Link>
                    </div>
                )}
            </div>
        </div>
    )
}

/**
 * client controller for desktop sidebar, mobile floating bottom dock, and left drawer menu.
 *
 * @param {Object} props — component props
 * @param {Object} props.navContext — resolved server navigation payload
 * @param {string} [props.mode="public"] — shell visual mode ("public" or "admin")
 * @returns {JSX.Element} desktop sidebar + mobile dock + accessible left drawer
 */
export default function AppNavigationClient({
    navContext,
    mode = "public",
}) {
    const pathname = usePathname()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [countOverride, setCountOverride] = useState(null)
    const closeButtonRef = useRef(null)
    const dockMoreButtonRef = useRef(null)

    const serverCount = Math.max(0, Number(navContext.unreadNotificationsCount || 0))
    const unreadCount = countOverride && countOverride.baseCount === serverCount
        ? countOverride.count
        : serverCount
    const unreadDockLabel = unreadCount > 99 ? "99+" : String(unreadCount)

    const dockItems = buildMobileDockItems({
        pathname,
        discoverLinks: navContext.discoverLinks,
        studioLinks: navContext.studioLinks,
        operationsLinks: navContext.operationsLinks,
    })

    /* synchronize live unread count when notification mutations emit client events */
    useEffect(() => {
        function handleNotificationsUpdated(event) {
            const nextCount = Math.max(0, Number(event?.detail?.unreadCount ?? 0))
            setCountOverride({
                baseCount: serverCount,
                count: nextCount,
            })
        }

        window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotificationsUpdated)
        return () => {
            window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotificationsUpdated)
        }
    }, [serverCount])

    /* manage escape key closing, body scroll lock, and initial focus when drawer is open */
    useEffect(() => {
        if (!isDrawerOpen) {
            return undefined
        }

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"

        const focusTimer = window.setTimeout(() => {
            closeButtonRef.current?.focus()
        }, 40)

        function handleKeyDown(event) {
            if (event.key === "Escape") {
                setIsDrawerOpen(false)
                dockMoreButtonRef.current?.focus()
            }
        }

        window.addEventListener("keydown", handleKeyDown)

        return () => {
            window.clearTimeout(focusTimer)
            document.body.style.overflow = previousOverflow
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [isDrawerOpen])

    /**
     * opens the mobile left sidebar drawer.
     */
    function handleOpenDrawer() {
        setIsDrawerOpen(true)
    }

    /**
     * closes the mobile left sidebar drawer.
     */
    function handleCloseDrawer() {
        setIsDrawerOpen(false)
    }

    return (
        <>
            {/* persistent desktop left sidebar */}
            <aside
                aria-label="Primary sidebar navigation"
                style={mode === "admin" ? undefined : { viewTransitionName: "site-sidebar" }}
                className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-border bg-surface z-20"
            >
                <SidebarPanelContent
                    navContext={navContext}
                    mode={mode}
                    pathname={pathname}
                    unreadNotificationsCount={unreadCount}
                />
            </aside>

            {/* compact icon-only rounded mobile floating dock with left-drawer "more" trigger */}
            <div
                style={mode === "admin" ? undefined : { viewTransitionName: "mobile-dock" }}
                className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-auto max-w-[calc(100vw-1.5rem)] pointer-events-none"
            >
                <nav
                    aria-label="Mobile navigation dock"
                    className="pointer-events-auto rounded-full border border-border/90 bg-surface/92 backdrop-blur-xl shadow-2xl px-2 py-1.5 ring-1 ring-foreground/5"
                >
                    <ul className="flex items-center gap-1.5">
                        {dockItems.map((item) => {
                            const active = isNavItemActive(item, pathname)
                            const showDockBadge = item.id === "notifications" && unreadCount > 0
                            const dockAriaLabel = showDockBadge
                                ? `Notifications (${unreadCount} unread)`
                                : item.label

                            return (
                                <li key={item.id}>
                                    <Link
                                        href={item.href}
                                        aria-label={dockAriaLabel}
                                        title={dockAriaLabel}
                                        aria-current={active ? "page" : undefined}
                                        className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 ${active ? "bg-accent/15 text-accent shadow-2xs" : "text-muted hover:text-foreground hover:bg-surface-hover"}`}
                                    >
                                        <NavIcon
                                            name={item.icon}
                                            className="h-5 w-5"
                                        />
                                        {showDockBadge && (
                                            <span className="absolute top-0.5 right-0.5 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] font-bold leading-none text-accent-foreground ring-2 ring-surface">
                                                {unreadDockLabel}
                                            </span>
                                        )}
                                    </Link>
                                </li>
                            )
                        })}

                        <li>
                            <button
                                ref={dockMoreButtonRef}
                                type="button"
                                onClick={handleOpenDrawer}
                                aria-expanded={isDrawerOpen}
                                aria-controls="mobile-nav-drawer"
                                aria-label="Open full navigation sidebar"
                                title="More navigation options"
                                className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 cursor-pointer ${isDrawerOpen ? "bg-accent text-accent-foreground shadow-sm" : "text-muted hover:text-foreground hover:bg-surface-hover"}`}
                            >
                                <NavIcon
                                    name="more"
                                    className="h-5 w-5"
                                />
                            </button>
                        </li>
                    </ul>
                </nav>
            </div>

            {/* smooth slide-over left full menu drawer for mobile & tablet viewports */}
            <div
                aria-hidden={!isDrawerOpen}
                className={`lg:hidden fixed inset-0 z-50 flex transition-[visibility] duration-300 ${isDrawerOpen ? "visible pointer-events-auto" : "invisible pointer-events-none"}`}
            >
                {/* fading backdrop */}
                <div
                    aria-hidden="true"
                    onClick={handleCloseDrawer}
                    className={`fixed inset-0 bg-background/75 backdrop-blur-xs transition-opacity duration-300 ease-out ${isDrawerOpen ? "opacity-100" : "opacity-0"}`}
                />

                {/* sliding left drawer sidebar panel */}
                <div
                    id="mobile-nav-drawer"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Full navigation sidebar"
                    className={`relative z-10 w-72 max-w-[85vw] h-full bg-surface border-r border-border shadow-2xl flex flex-col transform-gpu transition-transform duration-300 ease-out ${isDrawerOpen ? "translate-x-0" : "-translate-x-full"}`}
                >
                    <SidebarPanelContent
                        navContext={navContext}
                        mode={mode}
                        pathname={pathname}
                        unreadNotificationsCount={unreadCount}
                        inDrawer={true}
                        onCloseDrawer={handleCloseDrawer}
                        closeButtonRef={closeButtonRef}
                    />
                </div>
            </div>
        </>
    )
}
