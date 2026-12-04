/**
 * auth layout shell — app/(auth)/layout.jsx
 *
 * minimal centered masthead layout for login, signup, password recovery,
 * and access-restricted routes with quick home return and theme switch.
 */

import Link from "next/link"
import ThemeToggle from "@/components/layout/theme-toggle"
import { ROUTES } from "@/lib/constants/routes"

/**
 * wraps authentication screens inside a focused editorial container.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — auth page content
 * @returns {JSX.Element} auth layout
 */
export default function AuthLayout({ children }) {
    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            {/* quiet editorial auth header */}
            <header className="max-w-5xl w-full mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
                <Link
                    href={ROUTES.HOME}
                    className="flex items-center gap-2.5 group"
                >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground font-serif text-base font-bold">
                        S
                    </span>
                    <span className="font-serif text-xl font-semibold tracking-tight text-foreground group-hover:text-accent transition-colors">
                        StoryBlogs
                    </span>
                </Link>

                <div className="flex items-center gap-3">
                    <ThemeToggle />
                    <Link
                        href={ROUTES.HOME}
                        className="text-xs font-medium text-muted hover:text-foreground transition-colors"
                    >
                        ← Back to Feed
                    </Link>
                </div>
            </header>

            {/* centered auth folio card area */}
            <main className="flex flex-1 items-center justify-center px-4 py-10">
                {children}
            </main>
        </div>
    )
}
