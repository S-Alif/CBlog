/**
 * unauthorized access page — app/(auth)/unauthorized/page.jsx
 *
 * shown when a logged-in user attempts to access a resource
 * or route above their current role clearance level.
 */

import Link from "next/link"
import EditorialPageView from "@/components/layout/editorial-page-view"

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
        <EditorialPageView>
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 sm:p-10 text-center space-y-6 shadow-2xs">
            {/* warning icon badge */}
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive font-serif text-2xl font-bold">
                !
            </div>

            {/* error message block */}
            <div className="space-y-2">
                <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                    Access Restricted
                </h1>
                <p className="text-xs text-muted leading-relaxed">
                    You do not have the required permissions to open this workspace.
                </p>
            </div>

            {/* navigation actions */}
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <Link
                    href="/"
                    className="rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                >
                    Return Home
                </Link>

                <Link
                    href="/login"
                    className="rounded-lg border border-border bg-background px-5 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                >
                    Switch Account
                </Link>
            </div>
            </div>
        </EditorialPageView>
    )
}
