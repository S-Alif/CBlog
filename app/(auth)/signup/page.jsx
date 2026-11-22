/**
 * signup page — app/(auth)/signup/page.jsx
 *
 * renders registration form for new readers and writers.
 * server component hosting the interactive signup-form client component.
 */

import Link from "next/link"
import SignupForm from "@/components/auth/signup-form"

export const metadata = {
    title: "Sign Up",
    description: "create your storyblogs account to start reading and writing.",
}

/**
 * signup page view component.
 *
 * @returns {JSX.Element} registration page view
 */
export default function SignupPage() {
    return (
        <div className="flex flex-1 items-center justify-center px-4 py-12">
            {/* signup card container */}
            <div className="w-full max-w-md space-y-8">
                {/* page header */}
                <div className="text-center">
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">
                        Create your account
                    </h1>
                    <p className="mt-2 text-muted">
                        Join StoryBlogs to read and write amazing content.
                    </p>
                </div>

                {/* signup form component */}
                <SignupForm />

                {/* login link footer */}
                <p className="text-center text-sm text-muted">
                    Already have an account?{" "}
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
