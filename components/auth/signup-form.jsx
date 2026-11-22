/**
 * signup form component — components/auth/signup-form.jsx
 *
 * interactive form handling user registration.
 * supports role selection between regular readers and writers.
 */

"use client"

import { useActionState } from "react"
import { signupAction } from "@/app/actions/auth-actions"

/**
 * client form for submitting registration details.
 *
 * @returns {JSX.Element} interactive registration form
 */
export default function SignupForm() {
    const [state, formAction, isPending] = useActionState(signupAction, undefined)

    return (
        <form action={formAction} className="space-y-5">
            {/* form error alert */}
            {state?.message && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {state.message}
                </div>
            )}

            {/* user full name input */}
            <div className="space-y-2">
                <label
                    htmlFor="name"
                    className="block text-sm font-medium text-foreground"
                >
                    Full Name
                </label>
                <input
                    id="name"
                    name="name"
                    type="text"
                    placeholder="Your full name"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
                {/* name validation errors */}
                {state?.errors?.name && (
                    <p className="text-sm text-destructive">{state.errors.name[0]}</p>
                )}
            </div>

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
                <label
                    htmlFor="password"
                    className="block text-sm font-medium text-foreground"
                >
                    Password
                </label>
                <input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Min 8 characters"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
                {/* password criteria errors */}
                {state?.errors?.password && (
                    <ul className="text-sm text-destructive space-y-1">
                        {state.errors.password.map((error) => (
                            <li key={error}>• {error}</li>
                        ))}
                    </ul>
                )}
            </div>

            {/* account role selector radio options */}
            <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground">
                    I want to
                </label>
                <div className="flex gap-4">
                    {/* reader role option */}
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="radio"
                            name="role"
                            value="reader"
                            defaultChecked
                            className="text-accent focus:ring-accent"
                        />
                        <span className="text-sm text-foreground-secondary">
                            Read content
                        </span>
                    </label>

                    {/* writer role option */}
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="radio"
                            name="role"
                            value="writer"
                            className="text-accent focus:ring-accent"
                        />
                        <span className="text-sm text-foreground-secondary">
                            Write & read
                        </span>
                    </label>
                </div>
                {/* role selection error */}
                {state?.errors?.role && (
                    <p className="text-sm text-destructive">{state.errors.role[0]}</p>
                )}
            </div>

            {/* form submission button */}
            <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                {isPending ? "Creating account..." : "Create Account"}
            </button>
        </form>
    )
}
