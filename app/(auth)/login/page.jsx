/**
 * login page — app/(auth)/login/page.jsx
 *
 * renders the login interface for returning accounts.
 * server component hosting the login-form client component.
 */

import Link from "next/link"
import LoginForm from "@/components/auth/login-form"
import EditorialPageView from "@/components/layout/editorial-page-view"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"

/**
 * loads admin-configured seo and opengraph metadata for login page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.LOGIN)
}

/**
 * login page view component.
 *
 * @returns {JSX.Element} sign in page view
 */
export default function LoginPage() {
    return (
        <EditorialPageView>
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 space-y-7 shadow-2xs">
            {/* page header */}
            <div className="text-center space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                    Reader &amp; Writer Access
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Welcome back
                </h1>
                <p className="text-xs text-muted">
                    Sign in to continue reading and publishing on StoryBlogs.
                </p>
            </div>

            {/* login form component */}
            <LoginForm />

            {/* signup link footer */}
            <p className="text-center text-xs text-muted border-t border-border pt-5">
                Don&apos;t have an account?{" "}
                <Link
                    href={ROUTES.SIGNUP}
                    className="font-semibold text-accent hover:text-accent-hover transition-colors"
                >
                    Create one
                </Link>
            </p>
            </div>
        </EditorialPageView>
    )
}
