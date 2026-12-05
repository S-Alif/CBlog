/**
 * shared site footer — components/layout/site-footer.jsx
 *
 * balanced three-column literary colophon footer linking to discovery catalogs,
 * membership pass, creator workspace, and xml sitemap.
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
        <footer className="border-t border-border bg-surface-elevated/60 mt-20 pb-24 lg:pb-0">
            <div className="w-full px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs">
                {/* left brand colophon */}
                <div className="md:col-span-6 space-y-3">
                    <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-accent text-accent-foreground font-serif text-sm font-bold">
                            S
                        </span>
                        <span className="font-serif text-lg font-semibold tracking-tight text-foreground">
                            StoryBlogs
                        </span>
                    </div>
                    <p className="text-muted max-w-sm leading-relaxed">
                        Free community essays and curated serialized fiction. Designed for quiet reading and sustainable author earnings.
                    </p>
                </div>

                {/* reading & membership column */}
                <div className="md:col-span-3 space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Discover
                    </h3>
                    <ul className="space-y-2 font-medium text-foreground-secondary">
                        <li>
                            <Link
                                href={ROUTES.STORIES}
                                className="hover:text-accent transition-colors"
                            >
                                Serialized Stories
                            </Link>
                        </li>
                        <li>
                            <Link
                                href={ROUTES.BLOGS}
                                className="hover:text-accent transition-colors"
                            >
                                Free Blogs &amp; Essays
                            </Link>
                        </li>
                        <li>
                            <Link
                                href={ROUTES.SUBSCRIBE}
                                className="hover:text-accent transition-colors"
                            >
                                Monthly Pass ($3.99/mo)
                            </Link>
                        </li>
                    </ul>
                </div>

                {/* creators & platform column */}
                <div className="md:col-span-3 space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Publishing
                    </h3>
                    <ul className="space-y-2 font-medium text-foreground-secondary">
                        <li>
                            <Link
                                href={ROUTES.WRITE_BLOG}
                                className="hover:text-accent transition-colors"
                            >
                                Write an Article
                            </Link>
                        </li>
                        <li>
                            <Link
                                href={ROUTES.WRITE_STORY}
                                className="hover:text-accent transition-colors"
                            >
                                Start a Serialized Story
                            </Link>
                        </li>
                        <li>
                            <Link
                                href="/sitemap.xml"
                                className="hover:text-accent transition-colors"
                            >
                                XML Sitemap
                            </Link>
                        </li>
                    </ul>
                </div>
            </div>
        </footer>
    )
}
