/**
 * login page — app/(auth)/login/page.jsx
 *
 * renders the login interface for returning accounts.
 * server component hosting the login-form client component.
 */

import Link from "next/link"
import LoginForm from "@/components/auth/login-form"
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
        <div className="flex flex-1 items-center justify-center px-4 py-12">
            {/* login card container */}
            <div className="w-full max-w-md space-y-8">
                {/* page header */}
                <div className="text-center">
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">
                        Welcome back
                    </h1>
                    <p className="mt-2 text-muted">
                        Sign in to continue to StoryBlogs.
                    </p>
                </div>

                {/* login form component */}
                <LoginForm />

                {/* signup link footer */}
                <p className="text-center text-sm text-muted">
                    Don&apos;t have an account?{" "}
                    <Link
                        href="/signup"
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Create one
                    </Link>
                </p>
            </div>
        </div>
    )
}
