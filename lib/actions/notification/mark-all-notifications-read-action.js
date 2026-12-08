/**
 * mark all notifications read server action — lib/actions/notification/mark-all-notifications-read-action.js
 *
 * clears all unread notifications for the authenticated, active user and
 * revalidates the notifications inbox and user notification cache tag.
 */

"use server"

import { revalidatePath } from "next/cache"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"
import { markAllNotificationsAsRead } from "@/lib/notification/service"

/**
 * marks every unread notification owned by the authenticated user as read.
 */
export const markAllNotificationsReadAction = createAction({
    requireAuth: true,
    revalidationTags: ({ session }) => [`notifications-${session.userId}`],
    errorMessage: "failed to mark all notifications as read. please try again.",
    handler: async ({ session }) => {
        const markResult = await markAllNotificationsAsRead({
            userId: session.userId,
        })

        revalidatePath("/notifications")

        return actionSuccess("all notifications marked as read", markResult)
    },
})
