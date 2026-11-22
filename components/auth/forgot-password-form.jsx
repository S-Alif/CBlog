/**
 * forgot password form component — components/auth/forgot-password-form.jsx
 *
 * handles password reset requests by submitting email to forgotPasswordAction.
 * provides generic feedback regardless of account existence.
 */

"use client"

import { useActionState } from "react"
import { forgotPasswordAction } from "@/app/actions/auth-actions"

/**
 * client form for requesting a password reset email link.
 *
 * @returns {JSX.Element} interactive forgot password form
 */
export default function ForgotPasswordForm() {
    const [state, formAction, isPending] = useActionState(forgotPasswordAction, undefined)

    return (
        <form action={formAction} className="space-y-5">
            {/* success confirmation alert */}
            {state?.success && (
                <div className="rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-sm text-success">
                    {state.message}
                </div>
            )}

            {/* form error alert */}
            {state?.message && !state?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {state.message}
                </div>
            )}

            {/* target email address input */}
            <div className="space-y-2">
                <label
                    htmlFor="email"
                    className="block text-sm font-medium text-foreground"
                >
                    Email Address
                </label>
                <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
                {/* email validation errors */}
                {state?.errors?.email && (
                    <p className="text-sm text-destructive">{state.errors.email[0]}</p>
                )}
            </div>

            {/* form submission button */}
            <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                {isPending ? "Sending..." : "Send Reset Link"}
            </button>
        </form>
    )
}
