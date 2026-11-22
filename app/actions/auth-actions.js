/**
 * authentication server actions — app/actions/auth-actions.js
 *
 * server actions for sign up, sign in, log out and password reset.
 * all form mutations run on the server and use zod for validation.
 */

"use server"

import { redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { hashPassword, verifyPassword } from "@/lib/auth/password"
import { createSession, deleteSession } from "@/lib/auth/session"
import { generateToken, hashToken } from "@/lib/auth/tokens"
import { signupSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/auth/validation"

/**
 * registers a new user account with argon2 password hash.
 *
 * @param {Object} previousState — previous state passed from useActionState
 * @param {FormData} formData — raw form payload
 * @returns {Promise<Object>} validation error state or redirects to home
 */
export async function signupAction(previousState, formData) {
    /* parse and validate signup form input */
    const validationResult = signupSchema.safeParse({
        name: formData.get("name"),
        email: formData.get("email"),
        password: formData.get("password"),
        role: formData.get("role") || "reader",
    })

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const { name, email, password, role } = validationResult.data

    try {
        await connectToDatabase()

        /* check if email was already registered */
        const existingUser = await User.findOne({ email })

        if (existingUser) {
            return {
                errors: {
                    email: ["an account with this email already exists"],
                },
            }
        }

        /* hash raw password using argon2id */
        const hashedPassword = await hashPassword(password)

        /* create verification token for upcoming email confirmation flow */
        const rawVerificationToken = generateToken()
        const hashedVerificationToken = hashToken(rawVerificationToken)
        const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000)

        /* save new user in mongodb */
        const newUser = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
            emailVerificationToken: hashedVerificationToken,
            emailVerificationExpires: verificationExpires,
        })

        /* start authenticated session immediately upon signup */
        await createSession(
            newUser._id.toString(),
            newUser.role
        )

        /* todo: send email verification via nodemailer once smtp config is ready */

    } catch (error) {
        console.error("signup error:", error)
        return {
            message: "something went wrong. please try again.",
        }
    }

    /* redirect outside try/catch because next.js redirect throws a navigation error */
    redirect("/")
}

/**
 * authenticates an existing user against stored argon2 password hash.
 *
 * @param {Object} previousState — previous state passed from useActionState
 * @param {FormData} formData — raw form payload
 * @returns {Promise<Object>} validation error state or redirects to home
 */
export async function loginAction(previousState, formData) {
    /* parse and validate login credentials */
    const validationResult = loginSchema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
    })

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const { email, password } = validationResult.data

    try {
        await connectToDatabase()

        /* load user including password hash which is hidden by default */
        const user = await User.findOne({ email }).select("+password")

        if (!user) {
            return {
                message: "invalid email or password",
            }
        }

        /* compare password against stored argon2 hash */
        const isPasswordValid = await verifyPassword(user.password, password)

        if (!isPasswordValid) {
            return {
                message: "invalid email or password",
            }
        }

        /* create session cookie with user role */
        await createSession(
            user._id.toString(),
            user.role
        )

    } catch (error) {
        console.error("login error:", error)
        return {
            message: "something went wrong. please try again.",
        }
    }

    /* redirect outside try/catch */
    redirect("/")
}

/**
 * logs out the current user by deleting the session cookie.
 *
 * @returns {Promise<void>} redirects to login page
 */
export async function logoutAction() {
    await deleteSession()
    redirect("/login")
}

/**
 * handles forgot password requests and sets up reset token.
 *
 * @param {Object} previousState — previous state passed from useActionState
 * @param {FormData} formData — raw form payload
 * @returns {Promise<Object>} generic response to prevent email discovery
 */
export async function forgotPasswordAction(previousState, formData) {
    /* parse and validate target email */
    const validationResult = forgotPasswordSchema.safeParse({
        email: formData.get("email"),
    })

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const { email } = validationResult.data

    try {
        await connectToDatabase()

        const user = await User.findOne({ email })

        if (user) {
            /* generate token and expire in 1 hour */
            const rawResetToken = generateToken()
            const hashedResetToken = hashToken(rawResetToken)
            const resetExpires = new Date(Date.now() + 60 * 60 * 1000)

            user.passwordResetToken = hashedResetToken
            user.passwordResetExpires = resetExpires
            await user.save()

            /* todo: send reset email containing rawResetToken via nodemailer */
        }

    } catch (error) {
        console.error("forgot password error:", error)
    }

    /* always return identical generic message so attackers can't enumerate emails */
    return {
        success: true,
        message: "if an account with that email exists, we have sent a reset link.",
    }
}

/**
 * resets a user password using a verified token.
 *
 * @param {Object} previousState — previous state passed from useActionState
 * @param {FormData} formData — raw form payload
 * @returns {Promise<Object>} status message object
 */
export async function resetPasswordAction(previousState, formData) {
    /* parse and validate token and new password */
    const validationResult = resetPasswordSchema.safeParse({
        token: formData.get("token"),
        password: formData.get("password"),
    })

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const { token, password } = validationResult.data

    try {
        await connectToDatabase()

        /* hash incoming raw token to find match in database */
        const hashedToken = hashToken(token)

        /* look for matching user with active token that hasn't expired */
        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: new Date() },
        }).select("+passwordResetToken +passwordResetExpires")

        if (!user) {
            return {
                message: "invalid or expired reset token. please request a new one.",
            }
        }

        /* update password and clear reset fields */
        user.password = await hashPassword(password)
        user.passwordResetToken = undefined
        user.passwordResetExpires = undefined
        await user.save()

        return {
            success: true,
            message: "password reset successfully. you can now log in with your new password.",
        }

    } catch (error) {
        console.error("reset password error:", error)
        return {
            message: "something went wrong. please try again.",
        }
    }
}
