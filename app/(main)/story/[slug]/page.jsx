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
import Purchase from "@/lib/db/models/purchase"
import Report from "@/lib/db/models/report"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { calculateStoryPricing } from "@/lib/story/pricing"
import { getStorySubscriptionStatus } from "@/lib/story/library"
import { STORY_STATUS } from "@/lib/constants/content"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import StoryPurchaseBox from "@/components/story/story-purchase-box"
import ReportButton from "@/components/report/report-button"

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
        const [story, fallbackOgImage] = await Promise.all([
            Story.findOne({ slug }).populate("author", "name"),
            getGlobalFallbackOgImage(),
        ])

        if (!story) {
            return {
                title: "Story Not Found",
                robots: {
                    index: false,
                    follow: false,
                },
            }
        }

        const pageTitle = story.seo?.metaTitle || story.title
        const pageDescription = story.seo?.metaDescription || story.synopsis.slice(0, 160)

        return buildContentSeoMetadata({
            isPublished: story.status === STORY_STATUS.PUBLISHED,
            fallbackTitle: "Story Preview",
            title: pageTitle,
            description: pageDescription,
            canonicalPath: `/story/${story.slug}`,
            shareImage: story.seo?.shareImage || "",
            fallbackOgImage,
            ogType: "book",
            authorName: story.author?.name || "StoryBlogs Author",
        })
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
    const story = await Story.findOne({ slug }).populate("author", "name username bio avatar")

    if (!story) {
        notFound()
    }

    const session = await getSession()
    const isAuthor = session?.userId === story.author?._id?.toString()

    /* unpublished or removed stories cannot be previewed by non-authors to protect writer ip */
    if (story.status !== "published" && !isAuthor) {
        notFound()
    }

    /* increment views count */
    await Story.findByIdAndUpdate(story._id, { $inc: { viewsCount: 1 } })

    /* fetch published chapters (author can also see drafts) */
    const chapterQuery = { story: story._id }
    if (!isAuthor) {
        chapterQuery.status = "published"
    }

    const chapters = await Chapter.find(chapterQuery)
        .select("-content -iv -authTag")
        .sort({ chapterNumber: 1 })

    /* calculate pricing details and check full-story ownership */
    const pricing = calculateStoryPricing(
        chapters,
        story.isFreePreview,
        story.discountPercent || 15,
        story.isPlatformStory
    )

    const [existingFullPurchase, subscriptionStatus, existingReport] = await Promise.all([
        session?.userId
            ? Purchase.findOne({
                  user: session.userId,
                  story: story._id,
                  purchaseType: "story",
                  status: "fulfilled",
              }).lean()
            : null,
        session?.userId
            ? getStorySubscriptionStatus(session.userId, story._id.toString())
            : null,
        session?.userId && story.status === "published" && !isAuthor
            ? Report.exists({
                  targetType: "story",
                  targetId: story._id,
                  reporter: session.userId,
              })
            : null,
    ])

    return (
        <div className="max-w-4xl mx-auto px-4 py-16 space-y-12">
            {/* book overview hero */}
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-10 space-y-8">
                <div className="space-y-4">
                    {/* genre tags and status badges */}
                    <div className="flex flex-wrap items-center gap-2">
                        {story.isPlatformStory && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning/10 text-warning border border-warning/30">
                                StoryBlogs Original
                            </span>
                        )}

                        {story.isFeatured && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent/15 text-accent border border-accent/30">
                                ★ Platform Pick
                            </span>
                        )}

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

            {/* interactive pricing, coupon apply, and checkout options */}
            <StoryPurchaseBox
                storyId={story._id.toString()}
                storySlug={story.slug}
                baseTotal={pricing.baseTotal}
                discountedTotal={pricing.discountedTotal}
                discountPercent={pricing.discountPercent}
                paidChaptersCount={pricing.paidChaptersCount}
                firstChapterNumber={chapters[0]?.chapterNumber || null}
                isLoggedIn={Boolean(session?.userId)}
                isAuthor={isAuthor}
                alreadyOwned={Boolean(existingFullPurchase)}
                isPlatformStory={Boolean(story.isPlatformStory)}
                subscriptionStatus={subscriptionStatus}
            />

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

            {/* report story control */}
            {story.status === "published" && (
                <div className="pt-4 border-t border-border">
                    <ReportButton
                        targetType="story"
                        targetId={story._id.toString()}
                        redirectSlugPath={`/story/${story.slug}`}
                        isLoggedIn={Boolean(session?.userId)}
                        isAuthor={isAuthor}
                        alreadyReported={Boolean(existingReport)}
                    />
                </div>
            )}
        </div>
    )
}
