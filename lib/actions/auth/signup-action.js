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
import { toDbRoleCodes } from "@/lib/auth/role-mapper"
import { generateToken, hashToken } from "@/lib/auth/tokens"
import { signupSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"

/**
 * registers a new user account from validated signup data.
 */
export const signupAction = createAction({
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
            roles: toDbRoleCodes([role]),
            emailVerificationToken: hashedVerificationToken,
            emailVerificationExpires: verificationExpires,
        })

        /* log user in immediately with logical role key (never .env db code) */
        await createSession(
            newUser._id.toString(),
            [role]
        )

        return {
            redirectTo: "/",
        }
    },
})
