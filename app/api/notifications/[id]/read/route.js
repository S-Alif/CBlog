/**
 * mark single notification read api route — app/api/notifications/[id]/read/route.js
 *
 * marks a single notification owned by the authenticated user as read via patch or post.
 * returns 404 when the notification does not exist or belongs to another recipient.
 */

import { NextResponse } from "next/server"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { objectIdSchema } from "@/lib/validation/common"
import { markNotificationAsRead } from "@/lib/notification/service"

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
 * shared handler for marking one recipient-owned notification as read.
 *
 * @param {{ params: Promise<{ id: string }> }} context — next.js route context
 * @returns {Promise<NextResponse>} updated notification and unread count
 */
async function handleMarkNotificationRead(context) {
    try {
        const authResult = await authenticateNotificationRequest()

        if (authResult.errorResponse) {
            return authResult.errorResponse
        }

        const resolvedParams = await context.params
        const parsedId = objectIdSchema.safeParse(resolvedParams?.id)

        if (!parsedId.success) {
            const firstIssue = parsedId.error.issues?.[0]?.message || "invalid notification identifier"
            return buildErrorResponse(firstIssue, 400)
        }

        const markResult = await markNotificationAsRead({
            userId: authResult.session.userId,
            notificationId: parsedId.data,
        })

        if (!markResult) {
            return buildErrorResponse("notification not found", 404)
        }

        return NextResponse.json(
            {
                success: true,
                message: "notification marked as read",
                data: markResult,
            },
            { status: 200 }
        )
    } catch (caughtError) {
        console.error("mark notification read error:", caughtError)
        return buildErrorResponse("failed to mark notification as read", 500)
    }
}

/**
 * patch handler to mark a single notification as read.
 *
 * @param {import("next/server").NextRequest} _request — incoming request
 * @param {{ params: Promise<{ id: string }> }} context — route params context
 * @returns {Promise<NextResponse>} json response
 */
export async function PATCH(_request, context) {
    return handleMarkNotificationRead(context)
}

/**
 * post handler to mark a single notification as read (keepalive-friendly fallback).
 *
 * @param {import("next/server").NextRequest} _request — incoming request
 * @param {{ params: Promise<{ id: string }> }} context — route params context
 * @returns {Promise<NextResponse>} json response
 */
export async function POST(_request, context) {
    return handleMarkNotificationRead(context)
}
