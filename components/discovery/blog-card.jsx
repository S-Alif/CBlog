/**
 * blog discovery card — components/discovery/blog-card.jsx
 *
 * reusable editorial card displaying a free published article's title,
 * excerpt, read time, clickable topic tags, and author attribution.
 */

import Link from "next/link"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders a published free blog card.
 *
 * @param {Object} props — component props
 * @param {Object} props.blog — published blog document populated with author
 * @returns {JSX.Element} blog discovery card
 */
export default function BlogCard({ blog }) {
    const authorHandle = blog.author?.username || blog.author?._id?.toString()
    const visibleTags = (blog.tags || []).slice(0, 3)

    const formattedDate = blog.publishedAt || blog.createdAt
        ? new Date(blog.publishedAt || blog.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
        })
        : ""

    return (
        <article className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
            <div className="space-y-3">
                {/* reading metadata header */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider border border-border bg-background text-muted">
                        Free Essay
                    </span>
                    <span>
                        {blog.readTimeMinutes || 1} min read{formattedDate ? ` • ${formattedDate}` : ""}
                    </span>
                </div>

                {/* blog title */}
                <h3 className="text-base font-bold text-foreground leading-snug">
                    <Link
                        href={`/blog/${blog.slug}`}
                        className="hover:text-accent transition-colors"
                    >
                        {blog.title}
                    </Link>
                </h3>

                {/* excerpt */}
                {blog.excerpt && (
                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                        {blog.excerpt}
                    </p>
                )}

                {/* clickable tag pills */}
                {visibleTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {visibleTags.map((tagName) => (
                            <Link
                                key={tagName}
                                href={`${ROUTES.BLOGS}?tag=${encodeURIComponent(tagName)}`}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border border-border bg-background text-muted hover:text-foreground hover:border-border-hover transition-colors"
                            >
                                #{tagName}
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* card footer metadata & reader cta */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-border text-xs">
                <div className="flex items-center gap-2 text-muted min-w-0">
                    {authorHandle ? (
                        <Link
                            href={`/profile/${authorHandle}`}
                            className="font-medium text-foreground-secondary hover:text-accent transition-colors truncate"
                        >
                            {blog.author?.name || "StoryBlogs Writer"}
                        </Link>
                    ) : (
                        <span>StoryBlogs Writer</span>
                    )}
                    <span>•</span>
                    <span>{blog.viewsCount || 0} views</span>
                </div>

                <Link
                    href={`/blog/${blog.slug}`}
                    className="shrink-0 font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    Read →
                </Link>
            </div>
        </article>
    )
}
