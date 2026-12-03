/**
 * login form component — components/auth/login-form.jsx
 *
 * interactive form handling user authentication.
 * validates input on client with zod before invoking loginAction.
 */

"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { loginSchema } from "@/lib/auth/validation"
import { loginAction } from "@/lib/actions/auth/login-action"

/**
 * client form for user sign in.
 *
 * @returns {JSX.Element} interactive login form
 */
export default function LoginForm() {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    /**
     * validates credentials on the client and submits to the server action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = loginSchema.safeParse({
            email: formData.get("email"),
            password: formData.get("password"),
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await loginAction(parsed.data)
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
            {/* form error alert */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* user email address input */}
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

            {/* user password input */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <label
                        htmlFor="password"
                        className="block text-sm font-medium text-foreground"
                    >
                        Password
                    </label>
                    {/* forgot password link */}
                    <Link
                        href="/forgot-password"
                        className="text-sm text-accent hover:text-accent-hover transition-colors"
                    >
                        Forgot password?
                    </Link>
                </div>
                <input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Your password"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
                {/* password validation errors */}
                {fieldErrors?.password && (
                    <p className="text-sm text-destructive">{fieldErrors.password[0]}</p>
                )}
            </div>

            {/* form submission button */}
            <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                {isPending ? "Signing in..." : "Sign In"}
            </button>
        </form>
    )
}
