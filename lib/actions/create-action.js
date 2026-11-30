/**
 * server action higher-order function — lib/actions/create-action.js
 *
 * wraps server actions with auth/role checks, zod schema parsing,
 * database connection, optional mongodb transactions, cache tag updates,
 * and unified error handling.
 */

import "server-only"
import mongoose from "mongoose"
import { z } from "zod"
import { redirect } from "next/navigation"
import { updateTag } from "next/cache"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { ROLES, getCurrentUser } from "@/lib/auth/permissions"
import { actionError } from "@/lib/actions/action-response"

/**
 * checks if an error is a next.js internal redirect signal.
 *
 * @param {unknown} error — caught error
 * @returns {boolean} true if error was thrown by next.js redirect()
 */
function isRedirectError(error) {
    return Boolean(
        error &&
        typeof error === "object" &&
        typeof error.digest === "string" &&
        error.digest.startsWith("NEXT_REDIRECT")
    )
}

/**
 * extracts a safe readable message and optional data from caught errors.
 * plain Error instances thrown inside handlers expose their message directly,
 * while driver/runtime errors fall back to a generic safe message.
 *
 * @param {unknown} error — caught error
 * @param {string} fallbackMessage — default message when error is unexpected
 * @returns {{ message: string, data: * }} safe user-facing error details
 */
function formatCaughtError(error, fallbackMessage) {
    if (error && typeof error === "object") {
        /* mongodb duplicate key error */
        if (error.code === 11000) {
            const duplicateField = Object.keys(error.keyPattern || {})[0]
            return {
                message: duplicateField
                    ? `this ${duplicateField} is already in use.`
                    : "a record with these details already exists.",
                data: null,
            }
        }

        /* mongoose schema validation error */
        if (error.name === "ValidationError" && error.errors) {
            const firstError = Object.values(error.errors)[0]
            return {
                message: firstError?.message || fallbackMessage,
                data: null,
            }
        }

        /* invalid mongodb objectid format */
        if (error.name === "CastError") {
            return {
                message: "invalid record identifier provided.",
                data: null,
            }
        }

        /* explicit business/auth error thrown by an action handler */
        if (error instanceof Error && error.constructor === Error && !error.code && !error.type) {
            return {
                message: error.message || fallbackMessage,
                data: error.cause ?? null,
            }
        }
    }

    return {
        message: fallbackMessage,
        data: null,
    }
}

/**
 * higher-order function that wraps a server action handler with shared infrastructure.
 *
 * @param {Object} config — action configuration and handler
 * @param {Object} [config.schema] — optional zod schema validated via schema.parse()
 * @param {string[]} [config.allowedRoles] — roles permitted to run this action (implies auth required)
 * @param {boolean} [config.requireAuth=false] — require authenticated session without role restriction
 * @param {boolean} [config.loadUser=false] — load full user document into handler context
 * @param {boolean} [config.useTransaction=false] — run handler inside a mongodb transaction
 * @param {string[]|Function} [config.revalidationTags] — cache tags invalidated via updateTag on success
 * @param {string} [config.errorMessage="something went wrong. please try again."] — fallback error message
 * @param {Function} config.handler — async ({ data, session, user, formData, dbSession }) => response
 * @returns {(input?: *) => Promise<{ success: boolean, message: string, data: * }|void>} wrapped server action function
 */
export function createAction({
    schema = null,
    allowedRoles = null,
    requireAuth: authRequired = false,
    loadUser = false,
    useTransaction = false,
    revalidationTags = [],
    errorMessage = "something went wrong. please try again.",
    handler,
}) {
    if (typeof handler !== "function") {
        throw new Error("createAction requires a handler function")
    }

    return async function wrappedAction(input) {
        let redirectTarget = null
        let actionResult = null

        try {
            /* verify active session and role permissions */
            const needsAuth = authRequired || (Array.isArray(allowedRoles) && allowedRoles.length > 0)
            let session = null
            let user = null

            if (needsAuth) {
                session = await getSession()

                if (!session?.userId) {
                    redirect("/login")
                }

                if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
                    const isAdmin = session.role === ROLES.ADMIN
                    if (!isAdmin && !allowedRoles.includes(session.role)) {
                        redirect("/unauthorized")
                    }
                }
            }

            /* normalize formdata or plain object and validate with zod builtin parser */
            const isFormData = typeof FormData !== "undefined" && input instanceof FormData
            const rawInput = isFormData ? Object.fromEntries(input.entries()) : (input ?? {})
            const validatedData = schema ? schema.parse(rawInput) : rawInput

            /* connect to database (cached singleton connection) */
            await connectToDatabase()

            /* block banned accounts from executing authenticated actions */
            if (session?.userId) {
                const accountStatus = await User.findById(session.userId)
                    .select("isBanned")
                    .lean()

                if (accountStatus?.isBanned) {
                    throw new Error("your account has been suspended.")
                }
            }

            /* load full user document when handler needs profile details */
            if (loadUser && session?.userId) {
                user = await getCurrentUser()
            }

            const context = {
                data: validatedData,
                session,
                user,
                formData: isFormData ? input : null,
                dbSession: null,
            }

            /* run handler inside a mongodb transaction when requested */
            if (useTransaction) {
                const dbSession = await mongoose.startSession()
                try {
                    await dbSession.withTransaction(async () => {
                        context.dbSession = dbSession
                        actionResult = await handler(context)
                    })
                } catch (txError) {
                    /* fall back cleanly when local mongodb is standalone without a replica set */
                    const isStandaloneError = txError?.message?.includes("replica set") || txError?.code === 20
                    if (isStandaloneError && actionResult === null) {
                        context.dbSession = null
                        actionResult = await handler(context)
                    } else {
                        throw txError
                    }
                } finally {
                    await dbSession.endSession()
                }
            } else {
                actionResult = await handler(context)
            }

            /* defer redirect until after try/catch and transaction commit */
            if (actionResult && typeof actionResult === "object" && actionResult.redirectTo) {
                redirectTarget = actionResult.redirectTo
            }

            /* invalidate configured cache tags via updateTag when action succeeds */
            const isFailure = actionResult && actionResult.success === false
            if (!isFailure) {
                const tags = typeof revalidationTags === "function"
                    ? revalidationTags({
                          data: validatedData,
                          session,
                          result: actionResult,
                      })
                    : revalidationTags

                if (Array.isArray(tags)) {
                    for (const tag of tags) {
                        if (tag && typeof tag === "string") {
                            updateTag(tag)
                        }
                    }
                }
            }

            if (!redirectTarget) {
                return actionResult
            }

        } catch (error) {
            /* preserve next.js navigation redirects */
            if (isRedirectError(error)) {
                throw error
            }

            /* handle zod validation errors cleanly without leaking internals */
            if (error instanceof z.ZodError || error?.name === "ZodError") {
                const fieldErrors = error.flatten().fieldErrors
                const firstIssue = error.issues?.[0]?.message || "please fix the highlighted fields and try again."
                return actionError(firstIssue, fieldErrors)
            }

            console.error("server action error:", error)
            const formatted = formatCaughtError(error, errorMessage)
            return actionError(formatted.message, formatted.data)
        }

        if (redirectTarget) {
            redirect(redirectTarget)
        }
    }
}
