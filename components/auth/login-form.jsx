/**
 * login form component — components/auth/login-form.jsx
 *
 * interactive form handling user authentication.
 * collects credentials and calls server action with useActionState.
 */

"use client"

import Link from "next/link"
import { useActionState } from "react"
import { loginAction } from "@/app/actions/auth-actions"

/**
 * client form for user sign in.
 *
 * @returns {JSX.Element} interactive login form
 */
export default function LoginForm() {
    const [state, formAction, isPending] = useActionState(loginAction, undefined)

    return (
        <form action={formAction} className="space-y-5">
            {/* form error alert */}
            {state?.message && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {state.message}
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
                {state?.errors?.email && (
                    <p className="text-sm text-destructive">{state.errors.email[0]}</p>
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
                {state?.errors?.password && (
                    <p className="text-sm text-destructive">{state.errors.password[0]}</p>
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
