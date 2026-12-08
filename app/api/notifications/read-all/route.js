/**
 * mark all notifications read api route — app/api/notifications/read-all/route.js
 *
 * marks every unread notification belonging to the authenticated user as read
 * via patch or post.
 */

import { NextResponse } from "next/server"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { markAllNotificationsAsRead } from "@/lib/notification/service"

/**
 * builds a standardized json error response for notification endpoints.
 *
 * @param {string} message — user-facing error description
 * @param {number} status — http status code
 * @returns {NextResponse} formatted json response
 */
function buildErrorResponse(message, status) {
    return NextResponse.json(
        {
            success: false,
            message,
            data: null,
        },
        { status }
    )
}

/**
 * authenticates the request session and ensures the account exists and is active.
 *
 * @returns {Promise<{ session?: Object, errorResponse?: NextResponse }>} auth result
 */
async function authenticateNotificationRequest() {
    const session = await getSession()

    if (!session?.userId) {
        return {
            errorResponse: buildErrorResponse("authentication required", 401),
        }
    }

    await connectToDatabase()

    const user = await User.findById(session.userId)
        .select("_id isBanned")
        .lean()

    if (!user) {
        return {
            errorResponse: buildErrorResponse("authentication required", 401),
        }
    }

    if (user.isBanned) {
        return {
            errorResponse: buildErrorResponse("your account has been suspended", 403),
        }
    }

    return { session }
}

/**
 * shared handler for clearing all unread notifications for the signed-in user.
 *
 * @returns {Promise<NextResponse>} json payload containing modifiedCount and unreadCount
 */
async function handleMarkAllNotificationsRead() {
    try {
        const authResult = await authenticateNotificationRequest()

        if (authResult.errorResponse) {
            return authResult.errorResponse
        }

        const markResult = await markAllNotificationsAsRead({
            userId: authResult.session.userId,
        })

        return NextResponse.json(
            {
                success: true,
                message: "all notifications marked as read",
                data: markResult,
            },
            { status: 200 }
        )
    } catch (caughtError) {
        console.error("mark all notifications read error:", caughtError)
        return buildErrorResponse("failed to mark all notifications as read", 500)
    }
}

/**
 * patch handler to mark all notifications for the current user as read.
 *
 * @returns {Promise<NextResponse>} json response
 */
export async function PATCH() {
    return handleMarkAllNotificationsRead()
}

/**
 * post handler to mark all notifications for the current user as read.
 *
 * @returns {Promise<NextResponse>} json response
 */
export async function POST() {
    return handleMarkAllNotificationsRead()
}
