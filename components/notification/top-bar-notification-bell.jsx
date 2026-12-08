/**
 * top bar notification bell — components/notification/top-bar-notification-bell.jsx
 *
 * renders the persistent top-bar alert link with a live unread badge that
 * stays synchronized with in-app notification mutations via custom events.
 */

"use client"

import {
    useEffect,
    useState,
} from "react"
import Link from "next/link"
import NavIcon from "@/components/layout/nav-icons"
import { NOTIFICATIONS_UPDATED_EVENT } from "@/components/notification/notification-events"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders a top-bar notification bell link with live unread count indicator.
 *
 * @param {Object} props — component props
 * @param {number} [props.initialUnreadCount=0] — initial server unread notification count
 * @returns {JSX.Element} top-bar notification bell link
 */
export default function TopBarNotificationBell({ initialUnreadCount = 0 }) {
    const serverCount = Math.max(0, Number(initialUnreadCount || 0))
    const [countOverride, setCountOverride] = useState(null)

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

    const unreadCount = countOverride && countOverride.baseCount === serverCount
        ? countOverride.count
        : serverCount
    const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount)
    const accessibleLabel = unreadCount > 0
        ? `Notifications (${unreadCount} unread)`
        : "Notifications"

    return (
        <Link
            href={ROUTES.NOTIFICATIONS}
            aria-label={accessibleLabel}
            title={accessibleLabel}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface text-foreground-secondary hover:border-border-hover hover:bg-surface-hover hover:text-foreground transition-colors"
        >
            {/* notification bell icon */}
            <NavIcon
                name="bell"
                className="h-4 w-4"
            />

            {/* unread count badge */}
            {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold leading-none text-accent-foreground shadow-xs ring-2 ring-background">
                    {badgeLabel}
                </span>
            )}
        </Link>
    )
}
