/**
 * forgot password page — app/(auth)/forgot-password/page.jsx
 *
 * provides password reset request interface.
 * server component hosting forgot-password-form client component.
 */

import Link from "next/link"
import ForgotPasswordForm from "@/components/auth/forgot-password-form"

export const metadata = {
    title: "Forgot Password",
    description: "reset your storyblogs account password.",
}

/**
 * forgot password page view component.
 *
 * @returns {JSX.Element} forgot password view
 */
export default function ForgotPasswordPage() {
    return (
        <div className="flex flex-1 items-center justify-center px-4 py-12">
            {/* forgot password card container */}
            <div className="w-full max-w-md space-y-8">
                {/* page header */}
                <div className="text-center">
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">
                        Forgot your password?
                    </h1>
                    <p className="mt-2 text-muted">
                        Enter your email and we&apos;ll send you a reset link.
                    </p>
                </div>

                {/* forgot password form component */}
                <ForgotPasswordForm />

                {/* back to login footer */}
                <p className="text-center text-sm text-muted">
                    Remember your password?{" "}
                    <Link
                        href="/login"
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    )
}
