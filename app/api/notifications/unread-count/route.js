/**
 * unread notifications count api route — app/api/notifications/unread-count/route.js
 *
 * returns the live unread notification count scoped strictly to the
 * authenticated active user.
 */

import { NextResponse } from "next/server"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { getUnreadNotificationCount } from "@/lib/notification/service"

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
 * fetches the unread notification count for the authenticated user.
 *
 * @returns {Promise<NextResponse>} json payload containing unreadCount
 */
export async function GET() {
    try {
        const authResult = await authenticateNotificationRequest()

        if (authResult.errorResponse) {
            return authResult.errorResponse
        }

        const unreadCount = await getUnreadNotificationCount(authResult.session.userId)

        return NextResponse.json(
            {
                success: true,
                message: "unread count loaded",
                data: { unreadCount },
            },
            { status: 200 }
        )
    } catch (caughtError) {
        console.error("get unread notification count error:", caughtError)
        return buildErrorResponse("failed to load unread notification count", 500)
    }
}
