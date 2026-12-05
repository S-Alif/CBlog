/**
 * manage story & chapters — app/(main)/write/stories/[id]/page.jsx
 *
 * control center for an individual story.
 * allows editing story metadata, managing chapter releases, and configuring pricing/free previews.
 */

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import Coupon from "@/lib/db/models/coupon"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole, hasPermission } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import StoryForm from "@/components/story/story-form"
import StoryPricingForm from "@/components/story/story-pricing-form"
import StoryCouponForm from "@/components/story/story-coupon-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"
import { calculateStoryPricing, checkFreePreviewQuota } from "@/lib/story/pricing"
import { deleteChapterAction } from "@/lib/actions/story/delete-chapter-action"

export const instant = false

export const metadata = {
    title: "Manage Story",
    description: "manage story metadata and release new chapters.",
}

/**
 * story management screen component.
 *
 * @param {Object} props — page props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} story management view
 */
export default async function ManageStoryPage({ params }) {
    const session = await requirePermission(PERMISSIONS.WRITE_STORY)
    const { id } = await params

    await connectToDatabase()
    const story = await Story.findById(id)

    if (!story) {
        notFound()
    }

    const isAuthor = story.author.toString() === session.userId
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
    const canCurate = hasPermission(session.roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)

    if (!isAuthor && !isAdmin) {
        redirect("/unauthorized")
    }

    /* fetch chapters excluding heavy encrypted content */
    const chapters = await Chapter.find({ story: id })
        .select("-content -iv -authTag")
        .sort({ chapterNumber: 1 })

    /* check author's free preview story quota and load optional coupon */
    const quota = await checkFreePreviewQuota(session.userId, id)
    const existingCoupon = await Coupon.findOne({ story: id }).lean()
    const pricing = calculateStoryPricing(
        chapters,
        story.isFreePreview,
        story.discountPercent || 15,
        story.isPlatformStory
    )

    const serializedCoupon = existingCoupon
        ? {
              _id: existingCoupon._id.toString(),
              code: existingCoupon.code,
              discountPercent: existingCoupon.discountPercent,
              isActive: existingCoupon.isActive,
              expiresAt: existingCoupon.expiresAt
                  ? existingCoupon.expiresAt.toISOString()
                  : "",
              usedCount: existingCoupon.usedBy?.length || 0,
          }
        : null

    /* plain serialized story object for form */
    const plainStoryData = {
        _id: story._id.toString(),
        title: story.title,
        synopsis: story.synopsis,
        genres: story.genres,
        isFreePreview: story.isFreePreview,
        isPlatformStory: Boolean(story.isPlatformStory),
        isFeatured: Boolean(story.isFeatured),
        discountPercent: story.discountPercent || 15,
        status: story.status,
        seo: {
            metaTitle: story.seo?.metaTitle || "",
            metaDescription: story.seo?.metaDescription || "",
            shareImage: story.seo?.shareImage || "",
        },
    }

    return (
        <EditorialPageView transitionKey={story._id.toString()}>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
            {/* navigation header */}
            <StudioPageHeader
                eyebrow="Story Control Center"
                eyebrowTone="brass"
                title={story.title}
                description="Manage your chapters, metadata, coupons, and reader access options."
                secondaryAction={{
                    href: ROUTES.MY_STORIES,
                    label: "← My Stories",
                }}
                primaryAction={
                    story.status === "published"
                        ? {
                            href: `/story/${story.slug}`,
                            label: "View Public Book ↗",
                        }
                        : {
                            href: `/write/stories/${id}/chapters/new`,
                            label: "+ Add Chapter",
                        }
                }
            />

            {/* chapters management list section */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="font-serif text-xl font-semibold text-foreground">
                            Chapters ({chapters.length})
                        </h2>
                        <p className="text-xs text-muted">
                            Chapters are stored encrypted at rest with AES-256-GCM.
                        </p>
                    </div>

                    <Link
                        href={`/write/stories/${id}/chapters/new`}
                        className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs shrink-0"
                    >
                        + Add Next Chapter
                    </Link>
                </div>

                {chapters.length === 0 ? (
                    <div className="rounded-xl border border-border bg-surface p-8 text-center space-y-2">
                        <p className="text-sm font-medium text-foreground">
                            No chapters written yet
                        </p>
                        <p className="text-xs text-muted max-w-sm mx-auto">
                            Start adding chapters to begin publishing your story.
                        </p>
                        <Link
                            href={`/write/stories/${id}/chapters/new`}
                            className="inline-block mt-2 text-xs font-semibold text-accent hover:text-accent-hover"
                        >
                            Write Chapter 1 →
                        </Link>
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                        {chapters.map((chapter) => {
                            const isChapterFree = chapter.isFree || (story.isFreePreview && chapter.chapterNumber === 1)

                            return (
                                <div
                                    key={chapter._id.toString()}
                                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-hover/50 transition-colors"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-muted">
                                                CH {chapter.chapterNumber}
                                            </span>
                                            <h3 className="text-sm font-semibold text-foreground">
                                                {chapter.title}
                                            </h3>

                                            {isChapterFree ? (
                                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border bg-success/10 text-success border-success/20 uppercase">
                                                    Free
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border bg-surface-hover text-muted uppercase">
                                                    ${chapter.price ? chapter.price.toFixed(2) : "0.50"}
                                                </span>
                                            )}

                                            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border bg-surface-hover text-muted uppercase">
                                                {chapter.status}
                                            </span>
                                        </div>

                                        <p className="text-[11px] text-muted">
                                            {chapter.wordCount} words • ~{chapter.readTimeMinutes} min read
                                        </p>
                                    </div>

                                    {/* chapter actions */}
                                    <div className="flex items-center gap-3 pt-1 sm:pt-0">
                                        <Link
                                            href={`/write/stories/${id}/chapters/${chapter._id.toString()}`}
                                            className="text-xs text-accent hover:text-accent-hover"
                                        >
                                            Edit Chapter
                                        </Link>

                                        <form action={deleteChapterAction}>
                                            <input
                                                type="hidden"
                                                name="chapterId"
                                                value={chapter._id.toString()}
                                            />
                                            <button
                                                type="submit"
                                                className="text-xs text-destructive hover:text-destructive-hover"
                                            >
                                                Delete
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* story pricing and monetization section */}
            <div className="pt-8 border-t border-border space-y-4">
                <div>
                    <h2 className="font-serif text-xl font-semibold text-foreground">
                        Pricing, Discounts & Free Previews
                    </h2>
                    <p className="text-xs text-muted">
                        Configure chapter prices, full-story discounts (15% default), and free preview hooks.
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-6">
                    <StoryPricingForm
                        story={plainStoryData}
                        chapters={chapters}
                        quota={quota}
                    />
                </div>
            </div>

            {/* story discount coupon section */}
            <div className="pt-8 border-t border-border space-y-4">
                <div>
                    <h2 className="font-serif text-xl font-semibold text-foreground">
                        Promotional Coupon Code
                    </h2>
                    <p className="text-xs text-muted">
                        Create one discount coupon for this story. Readers can redeem it once on a full-story purchase.
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-6">
                    <StoryCouponForm
                        storyId={plainStoryData._id}
                        initialCoupon={serializedCoupon}
                        discountedStoryTotal={pricing.discountedTotal}
                    />
                </div>
            </div>

            {/* story details edit form section */}
            <div className="pt-8 border-t border-border space-y-4">
                <div>
                    <h2 className="font-serif text-xl font-semibold text-foreground">
                        Story Information & SEO
                    </h2>
                    <p className="text-xs text-muted">
                        Update your title, synopsis, and discoverability settings.
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-6">
                    <StoryForm
                        story={plainStoryData}
                        isAdmin={isAdmin}
                        canCurate={canCurate}
                    />
                </div>
            </div>
            </div>
        </EditorialPageView>
    )
}
