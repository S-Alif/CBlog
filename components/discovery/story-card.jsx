/**
 * story discovery card — components/discovery/story-card.jsx
 *
 * reusable editorial card displaying serialized story metadata,
 * curation badges, genre pills, author link, and reading/overview ctas.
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

    return (
        <article className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
            <div className="space-y-3">
                {/* status and curation badges */}
                <div className="flex flex-wrap items-center gap-2">
                    {story.isPlatformStory && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-warning/30 bg-warning/10 text-warning">
                            StoryBlogs Original
                        </span>
                    )}
                    {story.isFeatured && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-accent/30 bg-accent/10 text-accent">
                            Platform Pick
                        </span>
                    )}
                    {story.isFreePreview && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-success/30 bg-success/10 text-success">
                            Ch. 1 Free
                        </span>
                    )}
                    <span className="text-[11px] text-muted ml-auto">
                        {story.chaptersCount || 0} chapters
                    </span>
                </div>

                {/* story title */}
                <h3 className="text-base font-bold text-foreground leading-snug">
                    <Link
                        href={`/story/${story.slug}`}
                        className="hover:text-accent transition-colors"
                    >
                        {story.title}
                    </Link>
                </h3>

                {/* synopsis snippet */}
                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                    {story.synopsis}
                </p>

                {/* clickable genre taxonomy pills */}
                {visibleGenres.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {visibleGenres.map((genreName) => (
                            <Link
                                key={genreName}
                                href={`${ROUTES.STORIES}?genre=${encodeURIComponent(genreName)}`}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border border-border bg-background text-muted hover:text-foreground hover:border-border-hover transition-colors"
                            >
                                {genreName}
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* card footer metadata & action links */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-border text-xs">
                <div className="flex items-center gap-2 text-muted min-w-0">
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
                    <span>•</span>
                    <span>{story.viewsCount || 0} views</span>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-medium">
                    {(story.chaptersCount || 0) > 0 && (
                        <Link
                            href={`/story/${story.slug}/chapter/1`}
                            className="text-foreground hover:text-accent transition-colors"
                        >
                            Ch. 1
                        </Link>
                    )}
                    <Link
                        href={`/story/${story.slug}`}
                        className="text-accent hover:text-accent-hover transition-colors"
                    >
                        Overview →
                    </Link>
                </div>
            </div>
        </article>
    )
}
