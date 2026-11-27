/**
 * public story synopsis & table of contents — app/(main)/story/[slug]/page.jsx
 *
 * public presentation page for a serialized novel.
 * displays book synopsis, pricing breakdown, 15% full-purchase discount, and table of contents.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { calculateStoryPricing } from "@/lib/story/pricing"

export const instant = false

/**
 * generates dynamic seo and opengraph metadata for the story.
 *
 * @param {Object} props — route props
 * @param {Promise<{ slug: string }>} props.params — async route parameters
 * @returns {Promise<Object>} complete metadata object
 */
export async function generateMetadata({ params }) {
    const { slug } = await params

    try {
        await connectToDatabase()
        const story = await Story.findOne({ slug }).populate("author", "name")

        if (!story) {
            return {
                title: "Story Not Found",
            }
        }

        const pageTitle = story.seo?.metaTitle || story.title
        const pageDescription = story.seo?.metaDescription || story.synopsis.slice(0, 160)

        const metadataResult = {
            title: pageTitle,
            description: pageDescription,
            openGraph: {
                title: pageTitle,
                description: pageDescription,
                type: "book",
                authors: [story.author?.name || "StoryBlogs Author"],
            },
            twitter: {
                card: "summary_large_image",
                title: pageTitle,
                description: pageDescription,
            },
        }

        if (story.seo?.shareImage) {
            metadataResult.openGraph.images = [{ url: story.seo.shareImage }]
            metadataResult.twitter.images = [story.seo.shareImage]
        }

        return metadataResult

    } catch {
        return {
            title: "StoryBlogs Story",
        }
    }
}

/**
 * public story presentation screen component.
 *
 * @param {Object} props — route props
 * @param {Promise<{ slug: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} story details & chapters
 */
export default async function StoryDetailsPage({ params }) {
    const { slug } = await params

    await connectToDatabase()
    const story = await Story.findOne({ slug }).populate("author", "name username bio avatar role")

    if (!story) {
        notFound()
    }

    const session = await getSession()
    const isAuthor = session?.userId === story.author?._id?.toString()
    const isStaff = ["admin", "moderator", "editor"].includes(session?.role)

    /* unpublished drafts can only be previewed by author or staff */
    if (story.status !== "published" && !isAuthor && !isStaff) {
        notFound()
    }

    /* increment views count */
    await Story.findByIdAndUpdate(story._id, { $inc: { viewsCount: 1 } })

    /* fetch published chapters */
    const chapterQuery = { story: story._id }
    if (!isAuthor && !isStaff) {
        chapterQuery.status = "published"
    }

    const chapters = await Chapter.find(chapterQuery)
        .select("-content -iv -authTag")
        .sort({ chapterNumber: 1 })

    /* calculate pricing details and 15% full-purchase discount */
    const pricing = calculateStoryPricing(
        chapters,
        story.isFreePreview,
        story.discountPercent || 15
    )

    return (
        <div className="max-w-4xl mx-auto px-4 py-16 space-y-12">
            {/* book overview hero */}
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-10 space-y-8">
                <div className="space-y-4">
                    {/* genre tags and status badges */}
                    <div className="flex flex-wrap items-center gap-2">
                        {story.genres?.map((genre) => (
                            <span
                                key={genre}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-hover text-foreground-secondary border border-border"
                            >
                                {genre}
                            </span>
                        ))}

                        {story.isFreePreview && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent/10 text-accent border border-accent/20">
                                Free Preview Available
                            </span>
                        )}

                        <span className="text-xs text-muted ml-1">
                            • {story.chaptersCount} chapters • {story.viewsCount} views
                        </span>
                    </div>

                    {/* story title */}
                    <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
                        {story.title}
                    </h1>

                    {/* author byline */}
                    <div className="flex items-center justify-between pt-2">
                        <Link
                            href={`/profile/${story.author?._id?.toString()}`}
                            className="flex items-center gap-3 group"
                        >
                            <div className="h-10 w-10 rounded-full border border-border bg-surface-hover overflow-hidden flex items-center justify-center shrink-0">
                                {story.author?.avatar ? (
                                    <img
                                        src={story.author.avatar}
                                        alt={story.author.name}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="text-sm font-bold text-muted">
                                        {story.author?.name?.[0]?.toUpperCase() || "A"}
                                    </span>
                                )}
                            </div>

                            <div>
                                <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
                                    {story.author?.name}
                                </p>
                                <p className="text-xs text-muted">
                                    Author
                                </p>
                            </div>
                        </Link>

                        {/* author edit shortcut */}
                        {isAuthor && (
                            <Link
                                href={`/write/stories/${story._id.toString()}`}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                            >
                                Manage Story
                            </Link>
                        )}
                    </div>
                </div>

                {/* synopsis block */}
                <div className="pt-6 border-t border-border space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Synopsis
                    </h2>
                    <p className="text-sm sm:text-base text-foreground leading-relaxed whitespace-pre-line">
                        {story.synopsis}
                    </p>
                </div>
            </div>

            {/* pricing and purchase options banner */}
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-lg font-bold text-foreground">
                                Story Access & Purchasing
                            </h2>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-accent/10 text-accent border-accent/20">
                                15% Full Story Discount
                            </span>
                        </div>
                        <p className="text-xs text-muted">
                            Buy once for permanent lifetime access, or read through your monthly subscription pass.
                        </p>
                    </div>

                    {/* buy full story button */}
                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            {pricing.baseTotal > pricing.discountedTotal && (
                                <span className="text-xs text-muted line-through mr-1.5">
                                    ${pricing.baseTotal.toFixed(2)}
                                </span>
                            )}
                            <span className="text-xl font-extrabold text-foreground">
                                ${pricing.discountedTotal.toFixed(2)}
                            </span>
                        </div>

                        <Link
                            href={chapters[0] ? `/story/${story.slug}/chapter/${chapters[0].chapterNumber}` : `#`}
                            className="rounded-lg bg-accent px-5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm"
                        >
                            Start Reading
                        </Link>
                    </div>
                </div>

                {/* purchase terms and subscription notes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-border text-xs">
                    <div className="rounded-lg bg-surface-hover/50 p-3 space-y-1">
                        <span className="font-semibold text-foreground block">
                            ✓ Lifetime Access
                        </span>
                        <p className="text-[11px] text-muted">
                            Complete story purchase unlocks all {story.chaptersCount} chapters permanently.
                        </p>
                    </div>

                    <div className="rounded-lg bg-surface-hover/50 p-3 space-y-1">
                        <span className="font-semibold text-foreground block">
                            ✓ Monthly Purchase Cap
                        </span>
                        <p className="text-[11px] text-muted">
                            Readers can fully buy a maximum of 3 stories per month.
                        </p>
                    </div>

                    <div className="rounded-lg bg-surface-hover/50 p-3 space-y-1">
                        <span className="font-semibold text-foreground block">
                            ✓ $3.99/mo Monthly Pass
                        </span>
                        <p className="text-[11px] text-muted">
                            Subscribers get 3 story unlock slots refreshed every month.
                        </p>
                    </div>
                </div>
            </div>

            {/* table of contents section */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-foreground">
                        Table of Contents
                    </h2>
                    <span className="text-xs text-muted">
                        {chapters.length} total releases
                    </span>
                </div>

                {chapters.length === 0 ? (
                    <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
                        The author has not released any chapters for this story yet.
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                        {chapters.map((chapter) => {
                            const isFree = chapter.isFree || (story.isFreePreview && chapter.chapterNumber === 1)
                            const displayPrice = isFree ? "FREE" : `$${chapter.price ? chapter.price.toFixed(2) : "0.50"}`

                            return (
                                <Link
                                    key={chapter._id.toString()}
                                    href={`/story/${story.slug}/chapter/${chapter.chapterNumber}`}
                                    className="p-4 flex items-center justify-between hover:bg-surface-hover/50 transition-colors group"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2.5">
                                            <span className="text-xs font-bold text-muted group-hover:text-accent">
                                                CH {chapter.chapterNumber}
                                            </span>
                                            <h3 className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
                                                {chapter.title}
                                            </h3>
                                        </div>

                                        <p className="text-[11px] text-muted">
                                            {chapter.wordCount} words • ~{chapter.readTimeMinutes} min read
                                        </p>
                                    </div>

                                    {/* unlock price indicator */}
                                    <div className="flex items-center gap-3">
                                        {isFree ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border bg-success/10 text-success border-success/20 uppercase">
                                                Free to read
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border bg-surface-hover text-muted uppercase">
                                                {displayPrice}
                                            </span>
                                        )}
                                        <span className="text-xs text-muted group-hover:text-accent">
                                            Read →
                                        </span>
                                    </div>
                                </Link>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}
