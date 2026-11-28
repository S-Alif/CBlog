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
import { loginSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"

const handleLogin = createAction({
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

        await createSession(
            user._id.toString(),
            user.role
        )

        return {
            redirectTo: "/",
        }
    },
})

/**
 * authenticates an existing user with email and password.
 *
 * @param {Object} input — validated login credentials
 * @returns {Promise<Object>} unified action response or redirects to home
 */
export async function loginAction(input) {
    return handleLogin(input)
}
