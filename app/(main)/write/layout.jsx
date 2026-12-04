/**
 * creator studio workspace layout — app/(main)/write/layout.jsx
 *
 * adds a cohesive studio sub-navigation strip across article composition,
 * story management, and chapter drafting screens.
 */

import Link from "next/link"
import { ROUTES } from "@/lib/constants/routes"

const STUDIO_LINKS = [
    {
        href: ROUTES.WRITE_BLOG,
        label: "Write Article",
    },
    {
        href: ROUTES.MY_BLOGS,
        label: "My Articles",
    },
    {
        href: ROUTES.WRITE_STORY,
        label: "New Story",
    },
    {
        href: ROUTES.MY_STORIES,
        label: "My Stories",
    },
]

/**
 * wraps creator authoring routes inside a unified studio sub-navigation shell.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — active creator workspace view
 * @returns {JSX.Element} studio layout
 */
export default function CreatorStudioLayout({ children }) {
    return (
        <div>
            {/* studio workspace tab bar */}
            <div className="border-b border-border bg-surface-elevated/60">
                <div className="max-w-5xl mx-auto px-4 sm:px-8 h-12 flex items-center justify-between gap-4 overflow-x-auto">
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-widest border border-brass/35 bg-brass-surface text-brass">
                            Creator Studio
                        </span>
                    </div>

                    <nav className="flex items-center gap-5 text-xs font-medium whitespace-nowrap">
                        {STUDIO_LINKS.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="text-muted hover:text-accent transition-colors"
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>
                </div>
            </div>

            {children}
        </div>
    )
}
