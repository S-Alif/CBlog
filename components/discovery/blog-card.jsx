/**
 * blog discovery card — components/discovery/blog-card.jsx
 *
 * editorial essay card displaying title, excerpt, read time,
 * clickable topic tags, and author attribution.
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
        <article className="group rounded-xl border border-border bg-surface p-6 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 hover:border-border-hover hover:shadow-sm">
            <div className="space-y-3.5">
                {/* essay kicker line */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="font-semibold uppercase tracking-wider text-accent">
                        Free Essay
                    </span>
                    <span className="font-mono">
                        {blog.readTimeMinutes || 1}m{formattedDate ? ` • ${formattedDate}` : ""}
                    </span>
                </div>

                {/* serif essay title */}
                <h3 className="font-serif text-xl font-semibold text-foreground leading-snug tracking-tight">
                    <Link
                        href={`/blog/${blog.slug}`}
                        transitionTypes={["nav-forward"]}
                        className="group-hover:text-accent transition-colors"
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

                {/* topic tag pills */}
                {visibleTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {visibleTags.map((tagName) => (
                            <Link
                                key={tagName}
                                href={`${ROUTES.BLOGS}?tag=${encodeURIComponent(tagName)}`}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium border border-border bg-surface-elevated text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                #{tagName}
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* card footer byline & reader cta */}
            <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-border text-xs">
                <div className="flex items-center gap-2 text-muted min-w-0">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface-elevated border border-border text-[10px] font-semibold text-foreground-secondary shrink-0">
                        {blog.author?.name?.[0]?.toUpperCase() || "A"}
                    </span>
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
                </div>

                <Link
                    href={`/blog/${blog.slug}`}
                    transitionTypes={["nav-forward"]}
                    className="shrink-0 font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    Read →
                </Link>
            </div>
        </article>
    )
}
