/**
 * unauthorized access page — app/(auth)/unauthorized/page.jsx
 *
 * shown when a logged-in user attempts to access a resource
 * or route above their current role clearance level.
 */

import Link from "next/link"

export const metadata = {
    title: "Access Denied",
    description: "you do not have permission to view this page.",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * unauthorized error view component.
 *
 * @returns {JSX.Element} access denied prompt
 */
export default function UnauthorizedPage() {
    return (
        <div className="flex flex-1 items-center justify-center px-4 py-16">
            {/* error card container */}
            <div className="w-full max-w-md text-center space-y-6">
                {/* warning icon badge */}
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive text-2xl font-bold">
                    !
                </div>

                {/* error message block */}
                <div className="space-y-2">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Access Restricted
                    </h1>
                    <p className="text-sm text-muted">
                        You do not have the required permissions to access this area.
                    </p>
                </div>

                {/* navigation actions */}
                <div className="flex justify-center gap-4 pt-2">
                    {/* return to homepage link */}
                    <Link
                        href="/"
                        className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover transition-colors"
                    >
                        Return Home
                    </Link>

                    {/* switch account link */}
                    <Link
                        href="/login"
                        className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors"
                    >
                        Sign in with different account
                    </Link>
                </div>
            </div>
        </div>
    )
}
