/**
 * notifications inbox page — app/(main)/notifications/page.jsx
 *
 * authenticated user inbox displaying in-app alerts for new chapters,
 * blog moderation outcomes, and report escalations or resolutions.
 */

import { Suspense } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import EditorialPageView from "@/components/layout/editorial-page-view"
import NotificationsInboxClient from "@/components/notification/notifications-inbox-client"
import { requireAuth } from "@/lib/auth/permissions"
import { NOTIFICATION_QUERY_DEFAULTS } from "@/lib/constants/notifications"
import { ROUTES } from "@/lib/constants/routes"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { listUserNotifications } from "@/lib/notification/service"
import { listNotificationsQuerySchema } from "@/lib/notification/validation"

export const instant = false

export const metadata = {
    title: "Notifications",
    description: "review alerts for new chapters, editorial moderation updates, and report outcomes.",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * loads authenticated user's filtered notifications inside suspense boundary.
 *
 * @param {Object} props — loader props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} hydrated interactive inbox component
 */
async function NotificationsContent({ searchParams }) {
    await connection()

    const session = await requireAuth()
    await connectToDatabase()

    const user = await User.findById(session.userId)
        .select("_id isBanned")
        .lean()

    if (!user) {
        redirect(ROUTES.LOGIN)
    }

    if (user.isBanned) {
        redirect(ROUTES.UNAUTHORIZED)
    }

    const resolvedParams = await searchParams
    const parsedQuery = listNotificationsQuerySchema.safeParse(resolvedParams || {})
    const queryOptions = parsedQuery.success
        ? parsedQuery.data
        : {
            filter: "all",
            category: "all",
            page: NOTIFICATION_QUERY_DEFAULTS.DEFAULT_PAGE,
            limit: NOTIFICATION_QUERY_DEFAULTS.DEFAULT_LIMIT,
        }

    const inboxData = await listUserNotifications({
        userId: session.userId,
        filter: queryOptions.filter,
        category: queryOptions.category,
        page: queryOptions.page,
        limit: queryOptions.limit,
    })

    return (
        <NotificationsInboxClient
            notifications={inboxData.notifications}
            filter={queryOptions.filter}
            category={queryOptions.category}
            page={inboxData.page}
            totalPages={inboxData.totalPages}
            totalCount={inboxData.totalCount}
            unreadCount={inboxData.unreadCount}
        />
    )
}

/**
 * notifications page entrypoint wrapped in editorial view transitions and suspense.
 *
 * @param {Object} props — page props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {JSX.Element} editorial notifications inbox page
 */
export default function NotificationsPage({ searchParams }) {
    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
                {/* editorial inbox header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
                    <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Activity &amp; Alerts
                        </span>
                        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Notifications
                        </h1>
                        <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                            Track new chapters from authors you follow, article review outcomes, and moderation alerts in one place.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                            href={ROUTES.FOLLOWING}
                            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Following Feed
                        </Link>
                    </div>
                </div>

                {/* dynamic recipient-scoped inbox */}
                <Suspense
                    fallback={
                        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
                            Loading your notifications...
                        </div>
                    }
                >
                    <NotificationsContent searchParams={searchParams} />
                </Suspense>
            </div>
        </EditorialPageView>
    )
}
