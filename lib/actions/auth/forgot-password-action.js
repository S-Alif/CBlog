/**
 * forgot password server action — lib/actions/auth/forgot-password-action.js
 *
 * generates a 1-hour password reset token for matching accounts
 * and always returns a generic response to prevent email enumeration.
 */

"use server"

import User from "@/lib/db/models/user"
import { generateToken, hashToken } from "@/lib/auth/tokens"
import { forgotPasswordSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const handleForgotPassword = createAction({
    schema: forgotPasswordSchema,
    errorMessage: "if an account with that email exists, we have sent a reset link.",
    handler: async ({ data }) => {
        const { email } = data
        const user = await User.findOne({ email })

        if (user) {
            /* store hashed reset token with a 1-hour expiry window */
            const rawResetToken = generateToken()
            const hashedResetToken = hashToken(rawResetToken)
            const resetExpires = new Date(Date.now() + 60 * 60 * 1000)

            user.passwordResetToken = hashedResetToken
            user.passwordResetExpires = resetExpires
            await user.save()
        }

        /* always return the same generic message to avoid revealing account existence */
        return actionSuccess(
            "if an account with that email exists, we have sent a reset link."
        )
    },
})

/**
 * handles forgot password requests and creates reset tokens.
 *
 * @param {Object} input — validated email payload
 * @returns {Promise<Object>} generic success response
 */
export async function forgotPasswordAction(input) {
    return handleForgotPassword(input)
}
