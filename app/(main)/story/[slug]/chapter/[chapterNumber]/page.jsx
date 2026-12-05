/**
 * chapter reader screen — app/(main)/story/[slug]/chapter/[chapterNumber]/page.jsx
 *
 * pure server component reading experience for serialized fiction.
 * decrypts aes-256-gcm chapter manuscripts on the server and delivers rendered html directly.
 * enforces anti-copy protection (text selection disabled, zero client bundle hydration of raw text).
 * displays pricing options and 15% complete book discount when encountering locked chapters.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { decryptStoryContent } from "@/lib/crypto/encryption"
import { checkChapterAccess } from "@/lib/story/access"
import { calculateStoryPricing } from "@/lib/story/pricing"
import { getStorySubscriptionStatus } from "@/lib/story/library"
import { CHAPTER_STATUS, STORY_STATUS } from "@/lib/constants/content"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import ChapterPurchaseActions from "@/components/story/chapter-purchase-actions"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

/**
 * dynamic chapter metadata generation.
 *
 * @param {Object} props — route props
 * @param {Promise<{ slug: string, chapterNumber: string }>} props.params — async route parameters
 * @returns {Promise<Object>} chapter metadata
 */
export async function generateMetadata({ params }) {
    const { slug, chapterNumber } = await params

    try {
        await connectToDatabase()
        const [story, fallbackOgImage] = await Promise.all([
            Story.findOne({ slug }).select("title status seo.shareImage"),
            getGlobalFallbackOgImage(),
        ])

        if (!story) {
            return {
                title: "Chapter Not Found",
                robots: {
                    index: false,
                    follow: false,
                },
            }
        }

        const chapter = await Chapter.findOne({
            story: story._id,
            chapterNumber: Number(chapterNumber),
        }).select("title chapterNumber status")

        if (!chapter) {
            return {
                title: "Chapter Not Found",
                robots: {
                    index: false,
                    follow: false,
                },
            }
        }

        const isPublic = story.status === STORY_STATUS.PUBLISHED && chapter.status === CHAPTER_STATUS.PUBLISHED

        return buildContentSeoMetadata({
            isPublished: isPublic,
            fallbackTitle: "Chapter Preview",
            title: `Chapter ${chapter.chapterNumber}: ${chapter.title} — ${story.title}`,
            description: `Read Chapter ${chapter.chapterNumber} of ${story.title} on StoryBlogs.`,
            canonicalPath: `/story/${slug}/chapter/${chapter.chapterNumber}`,
            shareImage: story.seo?.shareImage || "",
            fallbackOgImage,
            ogType: "article",
        })
    } catch {
        return {
            title: "StoryBlogs Chapter Reader",
        }
    }
}

/**
 * server component providing decrypted chapter reading.
 *
 * @param {Object} props — route props
 * @param {Promise<{ slug: string, chapterNumber: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} chapter reader view
 */
export default async function ChapterReaderPage({ params }) {
    const { slug, chapterNumber } = await params
    const currentNumber = Number(chapterNumber)

    await connectToDatabase()
    const story = await Story.findOne({ slug }).populate("author", "name username avatar")

    if (!story) {
        notFound()
    }

    const chapter = await Chapter.findOne({
        story: story._id,
        chapterNumber: currentNumber,
    })

    if (!chapter) {
        notFound()
    }

    const session = await getSession()
    const isAuthor = session?.userId === story.author?._id?.toString()

    /* unpublished stories/chapters remain private to the author until published */
    if ((story.status !== "published" || chapter.status !== "published") && !isAuthor) {
        notFound()
    }

    /* verify reader access permissions — now async (checks db for purchases + subscription) */
    const [accessResult, subscriptionStatus] = await Promise.all([
        checkChapterAccess({
            chapter,
            story,
            userId: session?.userId,
            userRoles: session?.roles || session?.role,
        }),
        session?.userId
            ? getStorySubscriptionStatus(session.userId, story._id.toString())
            : null,
    ])

    /* fetch sibling chapters for navigation and pricing estimate */
    const allChapters = await Chapter.find({
        story: story._id,
        status: "published",
    }).select("chapterNumber price isFree")

    const pricing = calculateStoryPricing(
        allChapters,
        story.isFreePreview,
        story.discountPercent || 15,
        story.isPlatformStory
    )

    /* decrypt content on server only if reader has access */
    let plainContent = ""
    if (accessResult.hasAccess) {
        try {
            plainContent = decryptStoryContent(chapter.content, chapter.iv, chapter.authTag)
        } catch {
            plainContent = "<p>Error: Decryption failed for this manuscript.</p>"
        }
    }

    /* query adjacent chapters with titles for sequential book navigation */
    const previousChapter = await Chapter.findOne({
        story: story._id,
        chapterNumber: currentNumber - 1,
        status: "published",
    }).select("chapterNumber title")

    const nextChapter = await Chapter.findOne({
        story: story._id,
        chapterNumber: currentNumber + 1,
        status: "published",
    }).select("chapterNumber title")

    const authorHandle = story.author?.username || story.author?._id?.toString()
    const totalChapters = Math.max(1, Number(story.chaptersCount || allChapters.length || 1))
    const readingProgressPercent = Math.min(100, Math.round((chapter.chapterNumber / totalChapters) * 100))

    return (
        <EditorialPageView transitionKey={`${story.slug}-${chapter.chapterNumber}`}>
            <article className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
                {/* reader top navigation bar & hairline reading progress */}
                <div className="space-y-3">
                    <nav
                        aria-label="Chapter breadcrumb"
                        className="flex items-center justify-between gap-3 text-xs"
                    >
                        <Link
                            href={`/story/${story.slug}`}
                            transitionTypes={["nav-back"]}
                            className="text-muted hover:text-foreground transition-colors font-medium truncate"
                        >
                            ← {story.title}
                        </Link>

                        <div className="flex items-center gap-2.5 shrink-0">
                            {isAuthor && (
                                <Link
                                    href={`/write/stories/${story._id.toString()}/chapters/${chapter._id.toString()}`}
                                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    Edit
                                </Link>
                            )}

                            <span className="font-mono text-[11px] font-semibold text-foreground">
                                CH {chapter.chapterNumber} / {totalChapters}
                            </span>

                            <Link
                                href={`/story/${story.slug}`}
                                transitionTypes={["nav-back"]}
                                className="rounded-lg bg-surface border border-border px-2.5 py-1 text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                Index
                            </Link>
                        </div>
                    </nav>

                {/* subtle book progress bar */}
                <div
                    aria-hidden="true"
                    className="h-1 w-full rounded-full bg-surface-elevated overflow-hidden"
                >
                    <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{
                            width: `${readingProgressPercent}%`,
                        }}
                    />
                </div>
            </div>

            {/* chapter title spread */}
            <header className="space-y-3 text-center pt-2 pb-1">
                {(story.isPlatformStory || story.isFeatured) && (
                    <div className="flex items-center justify-center gap-2">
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
                    </div>
                )}

                <p className="font-mono text-[11px] uppercase tracking-widest text-accent font-semibold">
                    Chapter {chapter.chapterNumber}
                </p>

                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.15]">
                    {chapter.title}
                </h1>

                <p className="text-xs text-muted">
                    By{" "}
                    <Link
                        href={`/profile/${authorHandle}`}
                        className="font-medium text-foreground-secondary hover:text-accent transition-colors"
                    >
                        {story.author?.name}
                    </Link>{" "}
                    • {chapter.wordCount} words • ~{chapter.readTimeMinutes} min read
                </p>
            </header>

            {/*
              chapter reading body
              enforces select-none and server-only html delivery inside calm book margins
            */}
            {accessResult.hasAccess ? (
                <>
                    <section
                        className="select-none editorial-prose max-w-none rounded-2xl border border-border bg-surface px-6 py-9 sm:px-12 sm:py-14 shadow-2xs"
                        dangerouslySetInnerHTML={{ __html: plainContent }}
                    />

                    <div
                        aria-hidden="true"
                        className="text-center text-xs tracking-[0.45em] text-muted select-none pt-1"
                    >
                        •••
                    </div>
                </>
            ) : (
                /* premium content paywall lock notice with pricing breakdown */
                <div className="rounded-2xl border border-border bg-surface p-8 sm:p-10 text-center space-y-6 shadow-2xs">
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/35 bg-brass-surface text-brass mx-auto">
                        <svg
                            className="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.8}
                        >
                            <rect
                                x="5"
                                y="11"
                                width="14"
                                height="10"
                                rx="2"
                            />
                            <path
                                strokeLinecap="round"
                                d="M8 11V7a4 4 0 018 0v4"
                            />
                        </svg>
                    </div>

                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-elevated border border-border text-[11px] font-medium text-muted">
                            Chapter {chapter.chapterNumber} is Subscriber / Paid Content
                        </div>

                        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
                            Unlock This Chapter or the Complete Story
                        </h2>
                        <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
                            {story.isPlatformStory
                                ? "This StoryBlogs Original is preview-only with a monthly subscription. Purchase this chapter or the complete story for full access."
                                : `Support ${story.author?.name} and keep reading. Buying the complete story gives you lifetime access with a 15% discount.`}
                        </p>
                    </div>

                    {/* pricing options comparison grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto text-left">
                        {/* single chapter purchase card */}
                        <div className="rounded-xl border border-border bg-surface-hover/30 p-4 space-y-2">
                            <span className="text-[11px] font-semibold text-muted uppercase">
                                Single Chapter
                            </span>
                            <p className="text-xl font-bold text-foreground">
                                ${accessResult.chapterPrice.toFixed(2)}
                            </p>
                            <p className="text-[11px] text-muted leading-relaxed">
                                Unlock Chapter {chapter.chapterNumber} only.
                            </p>
                        </div>

                        {/* full story discounted bundle card */}
                        <div className="rounded-xl border border-accent/40 bg-accent/5 p-4 space-y-2 relative">
                            <span className="absolute top-3 right-3 text-[10px] font-bold text-accent bg-accent/10 border border-accent/20 px-2 py-0.5 rounded-full uppercase">
                                15% OFF
                            </span>
                            <span className="text-[11px] font-semibold text-accent uppercase">
                                Complete Story
                            </span>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-foreground">
                                    ${pricing.discountedTotal.toFixed(2)}
                                </span>
                                {pricing.baseTotal > pricing.discountedTotal && (
                                    <span className="text-xs text-muted line-through">
                                        ${pricing.baseTotal.toFixed(2)}
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-muted leading-relaxed">
                                Permanent access to all {story.chaptersCount} chapters.
                            </p>
                        </div>
                    </div>

                    <ChapterPurchaseActions
                        storyId={story._id.toString()}
                        storySlug={story.slug}
                        chapterId={chapter._id.toString()}
                        chapterNumber={chapter.chapterNumber}
                        chapterPrice={accessResult.chapterPrice}
                        discountedTotal={pricing.discountedTotal}
                        isLoggedIn={Boolean(session?.userId)}
                        isPlatformStory={Boolean(story.isPlatformStory)}
                        subscriptionStatus={subscriptionStatus}
                    />

                    <p className="text-[11px] text-muted">
                        Monthly Purchase Limit: Readers can fully buy up to 3 stories per month.
                    </p>
                </div>
            )}

            {/* sequential chapter navigation footer cards */}
            <footer className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch border-t border-border pt-8 text-xs">
                {previousChapter ? (
                    <Link
                        href={`/story/${story.slug}/chapter/${previousChapter.chapterNumber}`}
                        transitionTypes={["nav-back"]}
                        className="rounded-xl border border-border bg-surface px-4 py-3 text-left hover:border-accent hover:bg-surface-hover transition-colors flex flex-col justify-center gap-0.5"
                    >
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                            ← Previous
                        </span>
                        <span className="font-serif text-sm font-medium text-foreground truncate">
                            Ch. {previousChapter.chapterNumber}{previousChapter.title ? `: ${previousChapter.title}` : ""}
                        </span>
                    </Link>
                ) : (
                    <div className="hidden sm:block" />
                )}

                <Link
                    href={`/story/${story.slug}`}
                    transitionTypes={["nav-back"]}
                    className="rounded-xl border border-border bg-surface-elevated/60 px-4 py-3 text-center text-muted hover:text-foreground hover:border-border-hover transition-colors font-medium flex items-center justify-center"
                >
                    Table of Contents
                </Link>

                {nextChapter ? (
                    <Link
                        href={`/story/${story.slug}/chapter/${nextChapter.chapterNumber}`}
                        transitionTypes={["nav-forward"]}
                        className="rounded-xl bg-accent px-4 py-3 text-right text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs flex flex-col justify-center gap-0.5"
                    >
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                            Next Chapter →
                        </span>
                        <span className="font-serif text-sm font-medium truncate">
                            Ch. {nextChapter.chapterNumber}{nextChapter.title ? `: ${nextChapter.title}` : ""}
                        </span>
                    </Link>
                ) : (
                    <div className="hidden sm:block" />
                )}
            </footer>
            </article>
        </EditorialPageView>
    )
}
