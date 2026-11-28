/**
 * signup server action — lib/actions/auth/signup-action.js
 *
 * registers a new user account with argon2id password hashing
 * and creates an authenticated session cookie.
 */

"use server"

import User from "@/lib/db/models/user"
import { hashPassword } from "@/lib/auth/password"
import { createSession } from "@/lib/auth/session"
import { generateToken, hashToken } from "@/lib/auth/tokens"
import { signupSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"

const handleSignup = createAction({
    schema: signupSchema,
    errorMessage: "failed to create account. please try again.",
    handler: async ({ data }) => {
        const { name, email, password, role } = data

        /* prevent duplicate registrations on the same email */
        const existingUser = await User.findOne({ email })

        if (existingUser) {
            throw new Error("an account with this email already exists.", {
                cause: {
                    email: ["an account with this email already exists"],
                },
            })
        }

        const hashedPassword = await hashPassword(password)

        /* issue verification token for email confirmation flow */
        const rawVerificationToken = generateToken()
        const hashedVerificationToken = hashToken(rawVerificationToken)
        const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000)

        const newUser = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
            emailVerificationToken: hashedVerificationToken,
            emailVerificationExpires: verificationExpires,
        })

        /* log user in immediately after creating account */
        await createSession(
            newUser._id.toString(),
            newUser.role
        )

        return {
            redirectTo: "/",
        }
    },
})

/**
 * registers a new user account from validated signup data.
 *
 * @param {Object} input — validated signup payload
 * @returns {Promise<Object>} unified action response or redirects to home
 */
export async function signupAction(input) {
    return handleSignup(input)
}
