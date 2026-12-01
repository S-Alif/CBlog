/**
 * server action higher-order function — lib/actions/create-action.js
 *
 * wraps server actions with auth/role/permission checks using live db roles,
 * zod schema parsing, database connection, optional mongodb transactions,
 * cache tag updates, and unified error handling.
 */

import "server-only"
import mongoose from "mongoose"
import { z } from "zod"
import { redirect } from "next/navigation"
import { updateTag } from "next/cache"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { resolveUserRoles } from "@/lib/auth/role-mapper"
import {
    getPrimaryRole,
    hasAnyRole,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getCurrentUser } from "@/lib/auth/permissions"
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
 * @param {string[]} [config.requiredPermissions] — granular permissions required (implies auth required)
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
    requiredPermissions = null,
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
            const hasRoleRules = Array.isArray(allowedRoles) && allowedRoles.length > 0
            const hasPermRules = Array.isArray(requiredPermissions) && requiredPermissions.length > 0
            const needsAuth = authRequired || hasRoleRules || hasPermRules

            let session = null
            let user = null

            if (needsAuth) {
                session = await getSession()

                if (!session?.userId) {
                    redirect(ROUTES.LOGIN)
                }
            }

            /* normalize formdata or plain object and validate with zod builtin parser */
            const isFormData = typeof FormData !== "undefined" && input instanceof FormData
            const rawInput = isFormData ? Object.fromEntries(input.entries()) : (input ?? {})
            const validatedData = schema ? schema.parse(rawInput) : rawInput

            /* connect to database (cached singleton connection) */
            await connectToDatabase()

            /* verify live roles, temporary role expirations, and ban state from mongodb */
            if (session?.userId) {
                const accountRecord = await User.findById(session.userId)
                    .select("isBanned roles temporaryRoles")
                    .lean()

                if (!accountRecord) {
                    redirect(ROUTES.LOGIN)
                }

                if (accountRecord.isBanned) {
                    throw new Error("your account has been suspended.")
                }

                const liveRoles = resolveUserRoles(accountRecord)
                session = {
                    ...session,
                    roles: liveRoles,
                    role: getPrimaryRole(liveRoles),
                }

                if (hasRoleRules && !hasAnyRole(liveRoles, allowedRoles)) {
                    redirect(ROUTES.UNAUTHORIZED)
                }

                if (hasPermRules) {
                    const hasAllPerms = requiredPermissions.every((perm) =>
                        hasPermission(liveRoles, perm)
                    )
                    if (!hasAllPerms) {
                        redirect(ROUTES.UNAUTHORIZED)
                    }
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
