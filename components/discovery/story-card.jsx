/**
 * story discovery card — components/discovery/story-card.jsx
 *
 * literary book-folio card displaying serialized story metadata,
 * curation highlights, genre links, author attribution, and reading ctas.
 */

import Link from "next/link"
import { ROUTES } from "@/lib/constants/routes"

/**
 * renders a published serialized story summary card.
 *
 * @param {Object} props — component props
 * @param {Object} props.story — serialized story document populated with author
 * @returns {JSX.Element} story discovery card
 */
export default function StoryCard({ story }) {
    const authorHandle = story.author?.username || story.author?._id?.toString()
    const visibleGenres = (story.genres || []).slice(0, 3)
    const isSpotlight = Boolean(story.isPlatformStory || story.isFeatured)

    return (
        <article
            className={`group rounded-xl border bg-surface p-6 flex flex-col justify-between gap-5 transition-all hover:-translate-y-0.5 hover:border-border-hover hover:shadow-sm ${
                isSpotlight
                    ? "border-border border-l-2 border-l-brass"
                    : "border-border"
            }`}
        >
            <div className="space-y-3.5">
                {/* curation badges & chapter count */}
                <div className="flex flex-wrap items-center gap-2">
                    {story.isPlatformStory && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-brass/35 bg-brass-surface text-brass">
                            Original
                        </span>
                    )}
                    {story.isFeatured && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-brass/35 bg-brass-surface text-brass">
                            ★ Pick
                        </span>
                    )}
                    {story.isFreePreview && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-success/30 bg-success/10 text-success">
                            Ch. 1 Free
                        </span>
                    )}
                    <span className="text-[11px] text-muted ml-auto font-mono">
                        {story.chaptersCount || 0} ch
                    </span>
                </div>

                {/* serif book title */}
                <h3 className="font-serif text-xl font-semibold text-foreground leading-snug tracking-tight">
                    <Link
                        href={`/story/${story.slug}`}
                        transitionTypes={["nav-forward"]}
                        className="group-hover:text-accent transition-colors"
                    >
                        {story.title}
                    </Link>
                </h3>

                {/* synopsis snippet */}
                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                    {story.synopsis}
                </p>

                {/* genre pills */}
                {visibleGenres.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {visibleGenres.map((genreName) => (
                            <Link
                                key={genreName}
                                href={`${ROUTES.STORIES}?genre=${encodeURIComponent(genreName)}`}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium border border-border bg-surface-elevated text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                {genreName}
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* card footer byline & quick links */}
            <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-border text-xs">
                <div className="flex items-center gap-2 text-muted min-w-0">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface-elevated border border-border text-[10px] font-semibold text-foreground-secondary shrink-0">
                        {story.author?.name?.[0]?.toUpperCase() || "W"}
                    </span>
                    {authorHandle ? (
                        <Link
                            href={`/profile/${authorHandle}`}
                            className="font-medium text-foreground-secondary hover:text-accent transition-colors truncate"
                        >
                            {story.author?.name || "StoryBlogs Writer"}
                        </Link>
                    ) : (
                        <span>StoryBlogs Writer</span>
                    )}
                </div>

                <div className="flex items-center gap-3 shrink-0 font-medium">
                    {(story.chaptersCount || 0) > 0 && (
                        <Link
                            href={`/story/${story.slug}/chapter/1`}
                            transitionTypes={["nav-forward"]}
                            className="text-muted hover:text-foreground transition-colors"
                        >
                            Ch. 1
                        </Link>
                    )}
                    <Link
                        href={`/story/${story.slug}`}
                        transitionTypes={["nav-forward"]}
                        className="text-accent hover:text-accent-hover transition-colors"
                    >
                        Read →
                    </Link>
                </div>
            </div>
        </article>
    )
}
