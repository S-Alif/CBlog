/**
 * notification validation schemas — lib/notification/validation.js
 *
 * zod schemas validating notification read mutations and inbox filter queries
 * across route handlers, server actions, and page search params.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"
import {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_QUERY_DEFAULTS,
} from "@/lib/constants/notifications"

/**
 * validates single notification mark-as-read payloads
 */
export const markNotificationReadSchema = z.object({
    notificationId: objectIdSchema,
})

/**
 * validates notification inbox query parameters and pagination bounds
 */
export const listNotificationsQuerySchema = z.object({
    filter: z
        .enum([
            "all",
            "unread",
        ])
        .default("all"),
    category: z
        .enum([
            "all",
            NOTIFICATION_CATEGORIES.STORY,
            NOTIFICATION_CATEGORIES.MODERATION,
            NOTIFICATION_CATEGORIES.REPORT,
        ])
        .default("all"),
    page: z.coerce
        .number()
        .int({ message: "page must be an integer" })
        .min(1, { message: "page must be at least 1" })
        .default(NOTIFICATION_QUERY_DEFAULTS.DEFAULT_PAGE),
    limit: z.coerce
        .number()
        .int({ message: "limit must be an integer" })
        .min(1, { message: "limit must be at least 1" })
        .max(NOTIFICATION_QUERY_DEFAULTS.MAX_LIMIT, {
            message: `limit cannot exceed ${NOTIFICATION_QUERY_DEFAULTS.MAX_LIMIT}`,
        })
        .default(NOTIFICATION_QUERY_DEFAULTS.DEFAULT_LIMIT),
})
