/**
 * signup form component — components/auth/signup-form.jsx
 *
 * interactive form handling user registration.
 * validates input on client with zod before invoking signupAction.
 */

"use client"

import { useState, useTransition } from "react"
import { signupSchema } from "@/lib/auth/validation"
import { signupAction } from "@/lib/actions/auth/signup-action"

/**
 * client form for submitting registration details.
 *
 * @returns {JSX.Element} interactive registration form
 */
export default function SignupForm() {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    /**
     * validates signup fields on client and sends clean payload to server.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = signupSchema.safeParse({
            name: formData.get("name"),
            email: formData.get("email"),
            password: formData.get("password"),
            role: formData.get("role") || "reader",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await signupAction(parsed.data)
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
                {fieldErrors?.name && (
                    <p className="text-sm text-destructive">{fieldErrors.name[0]}</p>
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
                {fieldErrors?.email && (
                    <p className="text-sm text-destructive">{fieldErrors.email[0]}</p>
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
                {fieldErrors?.password && (
                    <ul className="text-sm text-destructive space-y-1">
                        {fieldErrors.password.map((error) => (
                            <li key={error}>• {error}</li>
                        ))}
                    </ul>
                )}
            </div>

            {/* account role selector editorial cards */}
            <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground">
                    How do you plan to use StoryBlogs?
                </label>
                <div className="grid grid-cols-2 gap-3">
                    {/* reader role card */}
                    <label className="rounded-xl border border-border bg-background p-3.5 cursor-pointer hover:border-border-hover has-[:checked]:border-accent has-[:checked]:bg-accent/5 transition-colors flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <input
                                type="radio"
                                name="role"
                                value="reader"
                                defaultChecked
                                className="text-accent focus:ring-accent"
                            />
                            <span className="text-xs font-semibold text-foreground">
                                Reader
                            </span>
                        </div>
                        <span className="text-[11px] text-muted leading-snug">
                            Read essays &amp; unlock serialized books
                        </span>
                    </label>

                    {/* writer role card */}
                    <label className="rounded-xl border border-border bg-background p-3.5 cursor-pointer hover:border-border-hover has-[:checked]:border-accent has-[:checked]:bg-accent/5 transition-colors flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <input
                                type="radio"
                                name="role"
                                value="writer"
                                className="text-accent focus:ring-accent"
                            />
                            <span className="text-xs font-semibold text-foreground">
                                Writer &amp; Reader
                            </span>
                        </div>
                        <span className="text-[11px] text-muted leading-snug">
                            Publish blogs, serials &amp; earn 70%
                        </span>
                    </label>
                </div>
                {/* role selection error */}
                {fieldErrors?.role && (
                    <p className="text-sm text-destructive">{fieldErrors.role[0]}</p>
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
