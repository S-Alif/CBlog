/**
 * notifications collection api route — app/api/notifications/route.js
 *
 * handles authenticated listing of the signed-in user's notifications with
 * validated filter, category, and pagination query parameters.
 */

import { NextResponse } from "next/server"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { listUserNotifications } from "@/lib/notification/service"
import { listNotificationsQuerySchema } from "@/lib/notification/validation"

/**
 * builds a standardized json error response for notification endpoints.
 *
 * @param {string} message — user-facing error description
 * @param {number} status — http status code
 * @param {*} [data=null] — optional validation error payload
 * @returns {NextResponse} formatted json response
 */
function buildErrorResponse(message, status, data = null) {
    return NextResponse.json(
        {
            success: false,
            message,
            data,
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
 * lists paginated notifications scoped strictly to the authenticated user.
 *
 * @param {import("next/server").NextRequest} request — incoming request
 * @returns {Promise<NextResponse>} paginated notification list and counts
 */
export async function GET(request) {
    try {
        const authResult = await authenticateNotificationRequest()

        if (authResult.errorResponse) {
            return authResult.errorResponse
        }

        const searchParams = request.nextUrl.searchParams
        const parsedQuery = listNotificationsQuerySchema.safeParse({
            filter: searchParams.get("filter") ?? undefined,
            category: searchParams.get("category") ?? undefined,
            page: searchParams.get("page") ?? undefined,
            limit: searchParams.get("limit") ?? undefined,
        })

        if (!parsedQuery.success) {
            const firstIssue = parsedQuery.error.issues?.[0]?.message || "invalid query parameters"
            return buildErrorResponse(
                firstIssue,
                400,
                parsedQuery.error.flatten().fieldErrors
            )
        }

        const notificationList = await listUserNotifications({
            userId: authResult.session.userId,
            ...parsedQuery.data,
        })

        return NextResponse.json(
            {
                success: true,
                message: "notifications loaded",
                data: notificationList,
            },
            { status: 200 }
        )
    } catch (caughtError) {
        console.error("get notifications error:", caughtError)
        return buildErrorResponse("failed to load notifications", 500)
    }
}
