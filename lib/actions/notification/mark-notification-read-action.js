/**
 * mark notification read server action — lib/actions/notification/mark-notification-read-action.js
 *
 * allows an authenticated, active user to mark one of their own notifications
 * as read and revalidates the notifications inbox and cache tags.
 */

"use server"

import { revalidatePath } from "next/cache"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"
import { markNotificationAsRead } from "@/lib/notification/service"
import { markNotificationReadSchema } from "@/lib/notification/validation"

/**
 * marks a single notification owned by the authenticated user as read.
 */
export const markNotificationReadAction = createAction({
    requireAuth: true,
    schema: markNotificationReadSchema,
    revalidationTags: ({ session }) => [`notifications-${session.userId}`],
    errorMessage: "failed to mark notification as read. please try again.",
    handler: async ({ data, session }) => {
        const markResult = await markNotificationAsRead({
            userId: session.userId,
            notificationId: data.notificationId,
        })

        if (!markResult) {
            throw new Error("notification not found")
        }

        revalidatePath("/notifications")

        return actionSuccess("notification marked as read", markResult)
    },
})
