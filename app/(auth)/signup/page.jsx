/**
 * signup page — app/(auth)/signup/page.jsx
 *
 * renders registration form for new readers and writers.
 * server component hosting the interactive signup-form client component.
 */

import Link from "next/link"
import SignupForm from "@/components/auth/signup-form"
import EditorialPageView from "@/components/layout/editorial-page-view"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"

/**
 * loads admin-configured seo and opengraph metadata for signup page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.SIGNUP)
}

/**
 * signup page view component.
 *
 * @returns {JSX.Element} registration page view
 */
export default function SignupPage() {
    return (
        <EditorialPageView>
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 space-y-7 shadow-2xs">
            {/* page header */}
            <div className="text-center space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                    Join StoryBlogs
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Create your account
                </h1>
                <p className="text-xs text-muted">
                    Start reading essays freely or publishing your own serialized stories.
                </p>
            </div>

            {/* signup form component */}
            <SignupForm />

            {/* login link footer */}
            <p className="text-center text-xs text-muted border-t border-border pt-5">
                Already have an account?{" "}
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
