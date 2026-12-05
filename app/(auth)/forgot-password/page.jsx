/**
 * forgot password page — app/(auth)/forgot-password/page.jsx
 *
 * provides password reset request interface.
 * server component hosting forgot-password-form client component.
 */

import Link from "next/link"
import ForgotPasswordForm from "@/components/auth/forgot-password-form"
import EditorialPageView from "@/components/layout/editorial-page-view"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"

/**
 * loads admin-configured seo and opengraph metadata for password recovery page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.FORGOT_PASSWORD)
}

/**
 * forgot password page view component.
 *
 * @returns {JSX.Element} forgot password view
 */
export default function ForgotPasswordPage() {
    return (
        <EditorialPageView>
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 space-y-7 shadow-2xs">
            {/* page header */}
            <div className="text-center space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                    Account Recovery
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Reset password
                </h1>
                <p className="text-xs text-muted">
                    Enter your email and we&apos;ll send a secure password reset link.
                </p>
            </div>

            {/* forgot password form component */}
            <ForgotPasswordForm />

            {/* back to login footer */}
            <p className="text-center text-xs text-muted border-t border-border pt-5">
                Remember your password?{" "}
                <Link
                    href={ROUTES.LOGIN}
                    className="font-semibold text-accent hover:text-accent-hover transition-colors"
                >
                    Sign in
                </Link>
            </p>
            </div>
        </EditorialPageView>
    )
}
