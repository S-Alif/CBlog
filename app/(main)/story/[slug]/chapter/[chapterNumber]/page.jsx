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

    /* query adjacent chapters for sequential navigation */
    const previousChapter = await Chapter.findOne({
        story: story._id,
        chapterNumber: currentNumber - 1,
        status: "published",
    }).select("chapterNumber")

    const nextChapter = await Chapter.findOne({
        story: story._id,
        chapterNumber: currentNumber + 1,
        status: "published",
    }).select("chapterNumber")

    return (
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
            {/* reader top navigation bar */}
            <nav className="flex items-center justify-between border-b border-border pb-4 text-xs">
                <Link
                    href={`/story/${story.slug}`}
                    className="text-muted hover:text-foreground transition-colors font-medium"
                >
                    ← {story.title}
                </Link>

                <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-foreground">
                        CH {chapter.chapterNumber} / {story.chaptersCount}
                    </span>

                    <Link
                        href={`/story/${story.slug}`}
                        className="rounded-lg bg-surface border border-border px-2.5 py-1 text-foreground hover:border-accent hover:text-accent transition-colors"
                    >
                        Index
                    </Link>
                </div>
            </nav>

            {/* chapter title header */}
            <header className="space-y-3 text-center pt-2">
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

                <p className="text-[11px] uppercase tracking-widest text-accent font-semibold">
                    Chapter {chapter.chapterNumber}
                </p>

                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
                    {chapter.title}
                </h1>

                <p className="text-xs text-muted">
                    By {story.author?.name} • {chapter.wordCount} words • ~{chapter.readTimeMinutes} min read
                </p>
            </header>

            {/*
              chapter reading body
              enforces select-none and server-only html delivery to protect against casual copying
            */}
            {accessResult.hasAccess ? (
                <section
                    className="select-none editorial-prose max-w-none rounded-2xl border border-border bg-surface px-6 py-8 sm:px-10 sm:py-12 shadow-2xs"
                    dangerouslySetInnerHTML={{ __html: plainContent }}
                />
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

            {/* chapter bottom navigation bar */}
            <footer className="flex items-center justify-between border-t border-border pt-8 text-xs">
                {previousChapter ? (
                    <Link
                        href={`/story/${story.slug}/chapter/${previousChapter.chapterNumber}`}
                        className="rounded-lg border border-border px-4 py-2 text-foreground hover:bg-surface-hover transition-colors font-medium"
                    >
                        ← Chapter {previousChapter.chapterNumber}
                    </Link>
                ) : (
                    <div />
                )}

                <Link
                    href={`/story/${story.slug}`}
                    className="text-muted hover:text-foreground font-medium"
                >
                    Table of Contents
                </Link>

                {nextChapter ? (
                    <Link
                        href={`/story/${story.slug}/chapter/${nextChapter.chapterNumber}`}
                        className="rounded-lg bg-accent px-4 py-2 text-accent-foreground hover:bg-accent-hover transition-colors font-medium"
                    >
                        Chapter {nextChapter.chapterNumber} →
                    </Link>
                ) : (
                    <div />
                )}
            </footer>
        </article>
    )
}
