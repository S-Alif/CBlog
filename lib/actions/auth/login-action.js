/**
 * login server action — lib/actions/auth/login-action.js
 *
 * authenticates an existing user against stored argon2id password hash
 * and starts an 8-hour browser session cookie.
 */

"use server"

import User from "@/lib/db/models/user"
import { verifyPassword } from "@/lib/auth/password"
import { createSession } from "@/lib/auth/session"
import { resolveUserRoles } from "@/lib/auth/role-mapper"
import { loginSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"

/**
 * authenticates an existing user with email and password.
 */
export const loginAction = createAction({
    schema: loginSchema,
    errorMessage: "failed to sign in. please try again.",
    handler: async ({ data }) => {
        const { email, password } = data

        /* explicitly select password since it is hidden by default on the schema */
        const user = await User.findOne({ email }).select("+password")

        if (!user) {
            throw new Error("invalid email or password")
        }

        const isPasswordValid = await verifyPassword(user.password, password)

        if (!isPasswordValid) {
            throw new Error("invalid email or password")
        }

        if (user.isBanned) {
            const reasonSuffix = user.banReason ? `: ${user.banReason}` : ""
            throw new Error(`your account has been suspended${reasonSuffix}`)
        }

        /* translate .env db role codes to logical role keys before storing in session */
        const activeRoles = resolveUserRoles(user)

        await createSession(
            user._id.toString(),
            activeRoles
        )

        return {
            redirectTo: "/",
        }
    },
})
