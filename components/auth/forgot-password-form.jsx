/**
 * forgot password form component — components/auth/forgot-password-form.jsx
 *
 * validates email on client with zod and submits reset request to server action.
 */

"use client"

import { useState, useTransition } from "react"
import { forgotPasswordSchema } from "@/lib/auth/validation"
import { forgotPasswordAction } from "@/lib/actions/auth/forgot-password-action"

/**
 * client form for requesting a password reset email link.
 *
 * @returns {JSX.Element} interactive forgot password form
 */
export default function ForgotPasswordForm() {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    /**
     * validates email address on client before triggering password reset action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = forgotPasswordSchema.safeParse({
            email: formData.get("email"),
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await forgotPasswordAction(parsed.data)
            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5"
        >
            {/* success confirmation alert */}
            {serverState?.success && (
                <div className="rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-sm text-success">
                    {serverState.message}
                </div>
            )}

            {/* form error alert */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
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
                {fieldErrors?.email && (
                    <p className="text-sm text-destructive">{fieldErrors.email[0]}</p>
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
