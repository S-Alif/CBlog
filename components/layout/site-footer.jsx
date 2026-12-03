/**
 * shared site footer — components/layout/site-footer.jsx
 *
 * clean editorial footer linking to discovery sections, membership, and studio.
 */

import Link from "next/link"
import { ROUTES } from "@/lib/constants/routes"

/**
 * global site footer component.
 *
 * @returns {JSX.Element} site footer
 */
export default function SiteFooter() {
    return (
        <footer className="border-t border-border bg-surface/60 mt-16">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
                <div className="space-y-1">
                    <p className="font-semibold text-foreground">
                        StoryBlogs
                    </p>
                    <p>
                        Free community blogs. Protected serialized fiction. Built for independent readers and writers.
                    </p>
                </div>

                {/* footer directory links */}
                <div className="flex flex-wrap items-center gap-5 font-medium">
                    <Link
                        href={ROUTES.STORIES}
                        className="hover:text-foreground transition-colors"
                    >
                        Stories
                    </Link>
                    <Link
                        href={ROUTES.BLOGS}
                        className="hover:text-foreground transition-colors"
                    >
                        Blogs
                    </Link>
                    <Link
                        href={ROUTES.SUBSCRIBE}
                        className="hover:text-accent transition-colors"
                    >
                        Monthly Pass
                    </Link>
                    <Link
                        href={ROUTES.WRITE_BLOG}
                        className="hover:text-foreground transition-colors"
                    >
                        Write
                    </Link>
                    <Link
                        href="/sitemap.xml"
                        className="hover:text-foreground transition-colors"
                    >
                        Sitemap
                    </Link>
                </div>
            </div>
        </footer>
    )
}
