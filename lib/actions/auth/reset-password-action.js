/**
 * reset password server action — lib/actions/auth/reset-password-action.js
 *
 * verifies a password reset token and updates the user's password hash.
 */

"use server"

import User from "@/lib/db/models/user"
import { hashPassword } from "@/lib/auth/password"
import { hashToken } from "@/lib/auth/tokens"
import { resetPasswordSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const handleResetPassword = createAction({
    schema: resetPasswordSchema,
    errorMessage: "failed to reset password. please try again.",
    handler: async ({ data }) => {
        const { token, password } = data

        /* compare hashed token against unexpired reset records */
        const hashedToken = hashToken(token)

        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: new Date() },
        }).select("+passwordResetToken +passwordResetExpires")

        if (!user) {
            throw new Error(
                "invalid or expired reset token. please request a new one."
            )
        }

        user.password = await hashPassword(password)
        user.passwordResetToken = undefined
        user.passwordResetExpires = undefined
        await user.save()

        return actionSuccess(
            "password reset successfully. you can now log in with your new password."
        )
    },
})

/**
 * resets a user password using a verified token.
 *
 * @param {Object} input — validated token and new password payload
 * @returns {Promise<Object>} unified action response
 */
export async function resetPasswordAction(input) {
    return handleResetPassword(input)
}
