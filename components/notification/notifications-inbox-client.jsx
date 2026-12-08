/**
 * interactive notifications inbox — components/notification/notifications-inbox-client.jsx
 *
 * renders url-driven notification filters, pagination, mark-as-read actions,
 * and contextual navigation links with live shell badge synchronization.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { emitUnreadNotificationsUpdate } from "@/components/notification/notification-events"
import { markAllNotificationsReadAction } from "@/lib/actions/notification/mark-all-notifications-read-action"
import { markNotificationReadAction } from "@/lib/actions/notification/mark-notification-read-action"
import {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_TYPES,
} from "@/lib/constants/notifications"
import { ROUTES } from "@/lib/constants/routes"
import { formatShortDate } from "@/lib/utils/format"

const READ_FILTER_TABS = [
    {
        id: "all",
        label: "All",
    },
    {
        id: "unread",
        label: "Unread",
    },
]

const CATEGORY_FILTER_TABS = [
    {
        id: "all",
        label: "All Topics",
    },
    {
        id: NOTIFICATION_CATEGORIES.STORY,
        label: "Stories",
    },
    {
        id: NOTIFICATION_CATEGORIES.MODERATION,
        label: "Moderation",
    },
    {
        id: NOTIFICATION_CATEGORIES.REPORT,
        label: "Reports",
    },
]

const CATEGORY_BADGE_STYLES = {
    [NOTIFICATION_CATEGORIES.STORY]: {
        label: "Story",
        badgeClass: "border-accent/30 bg-accent/10 text-accent",
    },
    [NOTIFICATION_CATEGORIES.MODERATION]: {
        label: "Moderation",
        badgeClass: "border-brass/35 bg-brass-surface text-brass",
    },
    [NOTIFICATION_CATEGORIES.REPORT]: {
        label: "Report",
        badgeClass: "border-warning/35 bg-warning/10 text-warning",
    },
}

const TYPE_DISPLAY_LABELS = {
    [NOTIFICATION_TYPES.CHAPTER_PUBLISHED]: "New Chapter",
    [NOTIFICATION_TYPES.BLOG_APPROVED]: "Approved",
    [NOTIFICATION_TYPES.BLOG_REJECTED]: "Rejected",
    [NOTIFICATION_TYPES.BLOG_REVISION_REQUESTED]: "Revision Requested",
    [NOTIFICATION_TYPES.REPORT_ESCALATED]: "Escalated",
    [NOTIFICATION_TYPES.REPORT_RESOLVED]: "Resolved",
}

/**
 * builds a canonical notifications url preserving active filter, category, and page.
 *
 * @param {Object} params — url query parameters
 * @param {string} [params.filter] — read state filter ("all" or "unread")
 * @param {string} [params.category] — category filter ("all" or category value)
 * @param {number} [params.page] — 1-based page number
 * @returns {string} normalized route path with query string
 */
function buildNotificationsHref({
    filter = "all",
    category = "all",
    page = 1,
}) {
    const search = new URLSearchParams()

    if (filter && filter !== "all") {
        search.set("filter", filter)
    }

    if (category && category !== "all") {
        search.set("category", category)
    }

    if (page && page > 1) {
        search.set("page", String(page))
    }

    const queryText = search.toString()
    return queryText ? `${ROUTES.NOTIFICATIONS}?${queryText}` : ROUTES.NOTIFICATIONS
}

/**
 * renders the interactive notifications inbox with filters, mark-read buttons, and pagination.
 *
 * @param {Object} props — inbox props
 * @param {Array<Object>} props.notifications — serialized notification items for current page
 * @param {string} props.filter — active read-state filter
 * @param {string} props.category — active category filter
 * @param {number} props.page — current 1-based page index
 * @param {number} props.totalPages — total available pages
 * @param {number} props.totalCount — total matching notifications across pages
 * @param {number} props.unreadCount — server-resolved unread count across all categories
 * @returns {JSX.Element} notifications inbox controls and feed
 */
export default function NotificationsInboxClient({
    notifications,
    filter,
    category,
    page,
    totalPages,
    totalCount,
    unreadCount,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [pendingItemId, setPendingItemId] = useState("")
    const [optimisticReadIds, setOptimisticReadIds] = useState({})
    const [clearedAllBaseUnread, setClearedAllBaseUnread] = useState(null)
    const [errorMessage, setErrorMessage] = useState("")

    const serverUnreadCount = Math.max(0, Number(unreadCount || 0))
    const isAllMarkedOptimistic = (
        clearedAllBaseUnread !== null && clearedAllBaseUnread === serverUnreadCount
    )
    const optimisticReadOnPage = notifications.filter(
        (item) => !item.isRead && Boolean(optimisticReadIds[item.id])
    ).length
    const effectiveUnreadCount = isAllMarkedOptimistic
        ? 0
        : Math.max(0, serverUnreadCount - optimisticReadOnPage)

    /**
     * marks a single unread notification as read via server action and syncs shell badges.
     *
     * @param {string} notificationId — target notification identifier
     */
    function handleMarkAsRead(notificationId) {
        if (!notificationId || isPending) {
            return
        }

        setErrorMessage("")
        setPendingItemId(notificationId)

        startTransition(async () => {
            try {
                const response = await markNotificationReadAction({ notificationId })

                if (response?.success) {
                    const nextUnreadCount = typeof response?.data?.unreadCount === "number"
                        ? Math.max(0, response.data.unreadCount)
                        : Math.max(0, effectiveUnreadCount - 1)

                    setOptimisticReadIds((previous) => ({
                        ...previous,
                        [notificationId]: true,
                    }))
                    emitUnreadNotificationsUpdate(nextUnreadCount)
                    router.refresh()
                } else {
                    setErrorMessage(response?.message || "unable to mark notification as read.")
                }
            } catch {
                setErrorMessage("unable to mark notification as read.")
            } finally {
                setPendingItemId("")
            }
        })
    }

    /**
     * marks all unread notifications for the signed-in user as read.
     */
    function handleMarkAllAsRead() {
        if (effectiveUnreadCount === 0 || isPending) {
            return
        }

        setErrorMessage("")
        setPendingItemId("all")

        startTransition(async () => {
            try {
                const response = await markAllNotificationsReadAction()

                if (response?.success) {
                    setClearedAllBaseUnread(serverUnreadCount)
                    emitUnreadNotificationsUpdate(0)
                    router.refresh()
                } else {
                    setErrorMessage(response?.message || "unable to mark all notifications as read.")
                }
            } catch {
                setErrorMessage("unable to mark all notifications as read.")
            } finally {
                setPendingItemId("")
            }
        })
    }

    /**
     * fires a keepalive mark-read request when following a contextual link on an unread alert.
     *
     * @param {Object} item — notification record being opened
     * @param {boolean} isItemRead — whether item is already read locally or on server
     */
    function handleNotificationLinkClick(item, isItemRead) {
        if (isItemRead || !item?.id) {
            return
        }

        const nextUnreadCount = Math.max(0, effectiveUnreadCount - 1)
        setOptimisticReadIds((previous) => ({
            ...previous,
            [item.id]: true,
        }))
        emitUnreadNotificationsUpdate(nextUnreadCount)

        fetch(`/api/notifications/${item.id}/read`, {
            method: "PATCH",
            keepalive: true,
        }).catch(() => {})
    }

    const hasActiveFilters = filter !== "all" || category !== "all"

    return (
        <div className="space-y-6">
            {/* filter toolbar and bulk read control */}
            <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* read status tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                        {READ_FILTER_TABS.map((tab) => {
                            const isActive = filter === tab.id
                            return (
                                <Link
                                    key={tab.id}
                                    href={buildNotificationsHref({
                                        filter: tab.id,
                                        category,
                                        page: 1,
                                    })}
                                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                        isActive
                                            ? "border-accent/40 bg-accent/10 text-accent font-semibold"
                                            : "border-border bg-background text-muted hover:text-foreground hover:border-border-hover"
                                    }`}
                                >
                                    <span>{tab.label}</span>
                                    {tab.id === "unread" && (
                                        <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                                            effectiveUnreadCount > 0
                                                ? "bg-accent text-accent-foreground"
                                                : "bg-surface-elevated text-muted"
                                        }`}>
                                            {effectiveUnreadCount}
                                        </span>
                                    )}
                                </Link>
                            )
                        })}
                    </div>

                    {/* mark all as read action */}
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span className="text-xs text-muted font-mono">
                            {totalCount} {totalCount === 1 ? "alert" : "alerts"}
                        </span>

                        <button
                            type="button"
                            onClick={handleMarkAllAsRead}
                            disabled={effectiveUnreadCount === 0 || isPending}
                            className="inline-flex items-center justify-center rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                            {isPending && pendingItemId === "all"
                                ? "Marking all..."
                                : "Mark all as read"}
                        </button>
                    </div>
                </div>

                {/* category filter pills */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-muted mr-1">
                        Category
                    </span>
                    {CATEGORY_FILTER_TABS.map((tab) => {
                        const isSelected = category === tab.id
                        return (
                            <Link
                                key={tab.id}
                                href={buildNotificationsHref({
                                    filter,
                                    category: tab.id,
                                    page: 1,
                                })}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                                    isSelected
                                        ? "border-foreground/30 bg-surface-elevated text-foreground font-semibold"
                                        : "border-border bg-background text-muted hover:text-foreground"
                                }`}
                            >
                                {tab.label}
                            </Link>
                        )
                    })}
                </div>
            </div>

            {/* mutation error banner */}
            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                >
                    {errorMessage}
                </div>
            )}

            {/* notifications list or empty state */}
            {notifications.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-10 sm:p-12 text-center space-y-3">
                    <h2 className="font-serif text-xl font-semibold text-foreground">
                        {filter === "unread"
                            ? "You are all caught up"
                            : "No notifications yet"}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
                        {hasActiveFilters
                            ? "No alerts match your active filter selection right now."
                            : "Alerts for new chapters from writers you follow, blog moderation reviews, and report activity will appear here."}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                        {hasActiveFilters ? (
                            <Link
                                href={ROUTES.NOTIFICATIONS}
                                className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                Clear Filters
                            </Link>
                        ) : (
                            <Link
                                href={ROUTES.STORIES}
                                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                            >
                                Explore Serialized Stories →
                            </Link>
                        )}
                    </div>
                </div>
            ) : (
                <ul className="space-y-3">
                    {notifications.map((item) => {
                        const isItemRead = (
                            Boolean(item.isRead)
                            || isAllMarkedOptimistic
                            || Boolean(optimisticReadIds[item.id])
                        )
                        const categoryMeta = CATEGORY_BADGE_STYLES[item.category] || {
                            label: "Alert",
                            badgeClass: "border-border bg-surface-elevated text-muted",
                        }
                        const typeLabel = TYPE_DISPLAY_LABELS[item.type] || ""
                        const isRejectionOrBan = (
                            item.type === NOTIFICATION_TYPES.BLOG_REJECTED
                            || item.metadata?.outcome === "ban"
                            || item.metadata?.outcome === "remove"
                        )
                        const noteText = typeof item.metadata?.note === "string"
                            ? item.metadata.note.trim()
                            : ""
                        const showNoteBlock = Boolean(
                            noteText && !item.message?.includes(noteText)
                        )
                        const isMarkingThisItem = isPending && pendingItemId === item.id

                        return (
                            <li
                                key={item.id}
                                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                                    isItemRead
                                        ? "border-border bg-surface"
                                        : "border-accent/25 border-l-4 border-l-accent bg-surface-elevated/60 shadow-2xs"
                                }`}
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                    {/* alert metadata, title, and message */}
                                    <div className="space-y-2 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!isItemRead && (
                                                <span
                                                    aria-label="Unread notification"
                                                    className="inline-block h-2 w-2 rounded-full bg-accent shrink-0"
                                                />
                                            )}

                                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                                isRejectionOrBan
                                                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                                                    : categoryMeta.badgeClass
                                            }`}>
                                                {categoryMeta.label}
                                            </span>

                                            {typeLabel && (
                                                <span className="text-[11px] font-medium text-muted">
                                                    {typeLabel}
                                                </span>
                                            )}

                                            <span className="text-[11px] text-muted">
                                                · {formatShortDate(item.createdAt)}
                                            </span>
                                        </div>

                                        <h2 className={`font-serif text-lg leading-snug ${
                                            isItemRead
                                                ? "font-medium text-foreground"
                                                : "font-semibold text-foreground"
                                        }`}>
                                            {item.title}
                                        </h2>

                                        <p className="text-xs sm:text-sm text-foreground-secondary leading-relaxed">
                                            {item.message}
                                        </p>

                                        {showNoteBlock && (
                                            <p className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-muted leading-relaxed">
                                                Note: {noteText}
                                            </p>
                                        )}
                                    </div>

                                    {/* mark-read and contextual navigation actions */}
                                    <div className="flex flex-wrap sm:flex-col sm:items-end items-center gap-2 shrink-0 pt-1 sm:pt-0">
                                        <Link
                                            href={item.link || ROUTES.NOTIFICATIONS}
                                            onClick={() => handleNotificationLinkClick(item, isItemRead)}
                                            className="inline-flex items-center justify-center rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                                        >
                                            View →
                                        </Link>

                                        {!isItemRead ? (
                                            <button
                                                type="button"
                                                disabled={isPending}
                                                onClick={() => handleMarkAsRead(item.id)}
                                                className="inline-flex items-center justify-center rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:border-accent hover:text-accent disabled:opacity-50 transition-colors cursor-pointer"
                                            >
                                                {isMarkingThisItem ? "Saving..." : "Mark as read"}
                                            </button>
                                        ) : (
                                            <span className="px-2 py-1 text-[11px] font-medium text-muted">
                                                Read
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}

            {/* pagination navigation */}
            {totalPages > 1 && (
                <nav
                    aria-label="Notifications pagination"
                    className="flex items-center justify-between gap-4 border-t border-border pt-4"
                >
                    <p className="text-xs text-muted font-mono">
                        Page {page} of {totalPages}
                    </p>

                    <div className="flex items-center gap-2">
                        {page > 1 ? (
                            <Link
                                href={buildNotificationsHref({
                                    filter,
                                    category,
                                    page: page - 1,
                                })}
                                className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                ← Previous
                            </Link>
                        ) : (
                            <span className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted opacity-50">
                                ← Previous
                            </span>
                        )}

                        {page < totalPages ? (
                            <Link
                                href={buildNotificationsHref({
                                    filter,
                                    category,
                                    page: page + 1,
                                })}
                                className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                Next →
                            </Link>
                        ) : (
                            <span className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted opacity-50">
                                Next →
                            </span>
                        )}
                    </div>
                </nav>
            )}
        </div>
    )
}
