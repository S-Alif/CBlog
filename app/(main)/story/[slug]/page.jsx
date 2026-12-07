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
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import {
    PERMISSIONS,
    hasPermission,
} from "@/lib/constants/roles"
import { calculateStoryPricing } from "@/lib/story/pricing"
import { getStorySubscriptionStatus } from "@/lib/story/library"
import { getThreadedCommentsForTarget } from "@/lib/comment/queries"
import { getFollowSummary } from "@/lib/follow/queries"
import { STORY_STATUS } from "@/lib/constants/content"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"
import StoryPurchaseBox from "@/components/story/story-purchase-box"
import ReportButton from "@/components/report/report-button"
import CommentSection from "@/components/comment/comment-section"
import FollowButton from "@/components/follow/follow-button"
import EditorialPageView from "@/components/layout/editorial-page-view"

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

    const [
        existingFullPurchase,
        subscriptionStatus,
        existingReport,
        currentUser,
        commentsData,
        authorFollowSummary,
    ] = await Promise.all([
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
        session?.userId ? getCurrentUser() : null,
        story.status === "published"
            ? getThreadedCommentsForTarget({
                  targetType: "story",
                  targetId: story._id.toString(),
                  contentAuthorId: story.author?._id?.toString() || null,
                  viewerId: session?.userId || null,
              })
            : Promise.resolve({
                  totalVisibleCount: 0,
                  threads: [],
              }),
        story.author?._id
            ? getFollowSummary({
                  targetUserId: story.author._id.toString(),
                  viewerId: session?.userId || null,
              })
            : Promise.resolve({
                  followersCount: 0,
                  followingCount: 0,
                  isFollowing: false,
              }),
    ])

    const isActiveViewer = Boolean(currentUser && !currentUser.isBanned)
    const liveRoles = isActiveViewer ? serializeUserRoles(currentUser).roles : []
    const canComment = hasPermission(liveRoles, PERMISSIONS.CREATE_COMMENT)
    const canFlagComments = hasPermission(liveRoles, PERMISSIONS.CREATE_REPORT)
    const canModerateComments = hasPermission(liveRoles, PERMISSIONS.MODERATE_COMMENTS)
    const canFollowAuthor = hasPermission(liveRoles, PERMISSIONS.FOLLOW_WRITER)

    const authorHandle = story.author?.username || story.author?._id?.toString()

    return (
        <EditorialPageView transitionKey={story.slug}>
            <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
                {/* top story catalog breadcrumb */}
                <nav
                    aria-label="Story breadcrumb"
                    className="flex items-center justify-between text-xs text-muted border-b border-border pb-4"
                >
                    <Link
                        href={ROUTES.STORIES}
                        transitionTypes={["nav-back"]}
                        className="font-medium hover:text-foreground transition-colors"
                    >
                        ← Serialized Stories
                    </Link>

                <span className="font-mono text-[11px]">
                    {story.chaptersCount} {story.chaptersCount === 1 ? "chapter" : "chapters"} • {story.viewsCount} views
                </span>
            </nav>

            {/* book jacket overview hero */}
            <div className={`rounded-2xl border bg-surface p-6 sm:p-10 space-y-8 shadow-2xs ${
                story.isPlatformStory || story.isFeatured
                    ? "border-border border-l-4 border-l-brass"
                    : "border-border"
            }`}>
                <div className="space-y-4">
                    {/* genre tags and status badges */}
                    <div className="flex flex-wrap items-center gap-2">
                        {story.isPlatformStory && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-brass-surface text-brass border border-brass/35">
                                StoryBlogs Original
                            </span>
                        )}

                        {story.isFeatured && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-brass-surface text-brass border border-brass/35">
                                ★ Platform Pick
                            </span>
                        )}

                        {story.genres?.map((genre) => (
                            <Link
                                key={genre}
                                href={`${ROUTES.STORIES}?genre=${encodeURIComponent(genre)}`}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-elevated text-foreground-secondary border border-border hover:border-accent hover:text-accent transition-colors"
                            >
                                {genre}
                            </Link>
                        ))}

                        {story.isFreePreview && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold bg-success/10 text-success border border-success/25">
                                Free Ch. 1 Preview
                            </span>
                        )}

                        <span className="text-xs text-muted font-mono ml-auto">
                            {story.chaptersCount} ch • {story.viewsCount} views
                        </span>
                    </div>

                    {/* story serif title */}
                    <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.1]">
                        {story.title}
                    </h1>

                    {/* author byline */}
                    <div className="flex items-center justify-between pt-2">
                        <Link
                            href={`/profile/${authorHandle}`}
                            className="flex items-center gap-3 group"
                        >
                            <div className="h-10 w-10 rounded-full border border-border bg-surface-elevated overflow-hidden flex items-center justify-center shrink-0">
                                {story.author?.avatar ? (
                                    <img
                                        src={story.author.avatar}
                                        alt={story.author.name}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="text-sm font-bold text-accent">
                                        {story.author?.name?.[0]?.toUpperCase() || "A"}
                                    </span>
                                )}
                            </div>

                            <div>
                                <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
                                    {story.author?.name}
                                </p>
                                <p className="text-xs text-muted">
                                    Serialized Author
                                </p>
                            </div>
                        </Link>

                        {/* follow writer or author edit shortcut */}
                        {isAuthor ? (
                            <Link
                                href={`/write/stories/${story._id.toString()}`}
                                className="rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                Manage Story
                            </Link>
                        ) : (
                            story.author?._id && (
                                <FollowButton
                                    targetUserId={story.author._id.toString()}
                                    authorName={story.author.name}
                                    redirectPath={`/story/${story.slug}`}
                                    initialIsFollowing={authorFollowSummary.isFollowing}
                                    initialFollowersCount={authorFollowSummary.followersCount}
                                    isLoggedIn={isActiveViewer}
                                    isSelf={false}
                                    canFollow={canFollowAuthor}
                                    variant="compact"
                                />
                            )
                        )}
                    </div>
                </div>

                {/* synopsis block */}
                <div className="pt-6 border-t border-border space-y-2.5">
                    <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                        Synopsis
                    </h2>
                    <p className="font-serif text-base sm:text-lg text-foreground-secondary leading-relaxed whitespace-pre-line">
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
                <div className="flex items-center justify-between border-t-2 border-foreground/85 pt-4">
                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                        Table of Contents
                    </h2>
                    <span className="text-xs font-mono text-muted">
                        {chapters.length} total releases
                    </span>
                </div>

                {chapters.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted">
                        The author has not released any chapters for this story yet.
                    </div>
                ) : (
                    <div className="rounded-2xl border border-border bg-surface divide-y divide-border overflow-hidden">
                        {chapters.map((chapter) => {
                            const isFree = chapter.isFree || (story.isFreePreview && chapter.chapterNumber === 1)
                            const displayPrice = isFree ? "FREE" : `$${chapter.price ? chapter.price.toFixed(2) : "0.50"}`

                            return (
                                <Link
                                    key={chapter._id.toString()}
                                    href={`/story/${story.slug}/chapter/${chapter.chapterNumber}`}
                                    transitionTypes={["nav-forward"]}
                                    className="px-5 py-4 flex items-center justify-between hover:bg-surface-elevated/70 transition-colors group"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-3">
                                            <span className="font-mono text-xs font-semibold text-muted group-hover:text-accent">
                                                CH {String(chapter.chapterNumber).padStart(2, "0")}
                                            </span>
                                            <h3 className="font-serif text-base font-semibold text-foreground group-hover:text-accent transition-colors">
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
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-semibold border bg-success/10 text-success border-success/25 uppercase">
                                                Free
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[10px] font-semibold border border-border bg-surface-elevated text-muted uppercase">
                                                {displayPrice}
                                            </span>
                                        )}
                                        <span className="text-xs font-medium text-muted group-hover:text-accent transition-colors">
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

            {/* threaded reader discussion */}
            {story.status === "published" && (
                <CommentSection
                    targetType="story"
                    targetId={story._id.toString()}
                    redirectPath={`/story/${story.slug}`}
                    initialTotalCount={commentsData.totalVisibleCount}
                    initialThreads={commentsData.threads}
                    isLoggedIn={isActiveViewer}
                    canComment={canComment}
                    canFlag={canFlagComments}
                    canModerate={canModerateComments}
                />
            )}
            </div>
        </EditorialPageView>
    )
}
