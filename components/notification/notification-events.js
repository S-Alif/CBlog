/**
 * notification client event bridge — components/notification/notification-events.js
 *
 * dispatches and listens for cross-component unread count updates so the
 * top bar bell, desktop sidebar, mobile drawer, and floating dock stay in sync.
 */

export const NOTIFICATIONS_UPDATED_EVENT = "storyblogs:notifications-updated"

/**
 * broadcasts the latest unread notification count to active shell listeners.
 *
 * @param {number} unreadCount — updated unread notification total
 */
export function emitUnreadNotificationsUpdate(unreadCount) {
    if (typeof window === "undefined") {
        return
    }

    const normalizedCount = Math.max(0, Number(unreadCount || 0))
    window.dispatchEvent(
        new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, {
            detail: {
                unreadCount: normalizedCount,
            },
        })
    )
}
