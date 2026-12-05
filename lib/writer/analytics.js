/**
 * writer analytics and earnings queries — lib/writer/analytics.js
 *
 * aggregates own blog status metrics, serialized story view/purchase analytics,
 * monthly revenue splits (70/30 writer/platform), subscription slot unlocks,
 * and coupon redemption summaries for the writer studio dashboard.
 */

import "server-only"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import Coupon from "@/lib/db/models/coupon"
import "@/lib/db/models/chapter"
import "@/lib/db/models/user"
import {
    BLOG_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { checkFreePreviewQuota } from "@/lib/story/pricing"

const RECENT_TRANSACTIONS_LIMIT = 20

/**
 * calculates net writer earnings in cents for a completed purchase.
 * platform originals route 100% revenue to the platform; writer stories keep 70%.
 *
 * @param {number} amountPaidCents — gross payment in usd cents after discounts
 * @param {boolean} isPlatformStory — whether the story is platform-owned
 * @returns {number} net author earnings in usd cents
 */
export function calculateWriterShareCents(amountPaidCents, isPlatformStory) {
    if (isPlatformStory) {
        return 0
    }

    const numericAmount = Number(amountPaidCents || 0)
    if (numericAmount <= 0) {
        return 0
    }

    return Math.round(numericAmount * PRICING_CONSTANTS.WRITER_REVENUE_SHARE)
}

/**
 * extracts normalized yyyy-mm month key from a purchase record.
 *
 * @param {Object} purchase — purchase document
 * @returns {string} normalized month string (e.g. "2026-11")
 */
function resolvePurchaseMonthKey(purchase) {
    if (typeof purchase?.purchaseMonth === "string" && purchase.purchaseMonth.trim()) {
        return purchase.purchaseMonth.trim()
    }

    if (purchase?.createdAt) {
        return new Date(purchase.createdAt).toISOString().slice(0, 7)
    }

    return "unknown"
}

/**
 * aggregates author blog metrics, status counts, revision alerts, and view totals.
 *
 * @param {Array<Object>} blogs — lean blog documents owned by author
 * @returns {Object} normalized blog analytics summary
 */
function summarizeAuthorBlogs(blogs) {
    const statusCounts = {
        [BLOG_STATUS.PUBLISHED]: 0,
        [BLOG_STATUS.APPROVED]: 0,
        [BLOG_STATUS.PENDING]: 0,
        [BLOG_STATUS.NEEDS_REVISION]: 0,
        [BLOG_STATUS.DRAFT]: 0,
        [BLOG_STATUS.REJECTED]: 0,
        [BLOG_STATUS.REMOVED]: 0,
    }

    let totalViews = 0
    let flaggedCount = 0
    const needsAttention = []

    const rows = blogs.map((blog) => {
        const currentStatus = blog.status || BLOG_STATUS.DRAFT
        if (Object.hasOwn(statusCounts, currentStatus)) {
            statusCounts[currentStatus] += 1
        }

        const viewsCount = Number(blog.viewsCount || 0)
        totalViews += viewsCount

        const isFlagged = Boolean(blog.isFlaggedForReview)
        if (isFlagged) {
            flaggedCount += 1
        }

        const row = {
            id: blog._id.toString(),
            title: blog.title,
            slug: blog.slug,
            status: currentStatus,
            viewsCount,
            readTimeMinutes: Number(blog.readTimeMinutes || 1),
            revisionNote: blog.revisionNote || "",
            reportCount: Number(blog.reportCount || 0),
            isFlaggedForReview: isFlagged,
            removalReason: blog.removalReason || "",
            publishedAt: blog.publishedAt
                ? blog.publishedAt.toISOString()
                : null,
            updatedAt: blog.updatedAt
                ? blog.updatedAt.toISOString()
                : null,
        }

        if (
            currentStatus === BLOG_STATUS.NEEDS_REVISION
            || currentStatus === BLOG_STATUS.REJECTED
            || isFlagged
        ) {
            needsAttention.push(row)
        }

        return row
    })

    return {
        totalCount: rows.length,
        totalViews,
        flaggedCount,
        statusCounts,
        needsAttention,
        rows,
    }
}

/**
 * builds coupon lookup keyed by serialized story id.
 *
 * @param {Array<Object>} coupons — lean coupon documents authored by user
 * @returns {Map<string, Object>} map from storyId string to coupon summary
 */
function buildCouponLookup(coupons) {
    const couponMap = new Map()

    for (const coupon of coupons) {
        if (!coupon.story) continue

        const storyId = coupon.story.toString()
        couponMap.set(storyId, {
            code: coupon.code,
            discountPercent: Number(coupon.discountPercent || 0),
            isActive: Boolean(coupon.isActive),
            redemptionsCount: Array.isArray(coupon.usedBy)
                ? coupon.usedBy.length
                : 0,
            expiresAt: coupon.expiresAt
                ? coupon.expiresAt.toISOString()
                : null,
        })
    }

    return couponMap
}

/**
 * aggregates per-story, monthly, and overall revenue analytics for serialized fiction.
 *
 * @param {Object} params — aggregation inputs
 * @param {Array<Object>} params.stories — author's lean story documents
 * @param {Array<Object>} params.purchases — fulfilled/refunded purchases across author's stories
 * @param {Map<string, number>} params.slotUnlockCounts — monthly pass slot unlocks keyed by storyId
 * @param {Map<string, Object>} params.couponLookup — coupon metadata keyed by storyId
 * @returns {Object} story totals, per-story analytics rows, monthly revenue list, and recent sales ledger
 */
function aggregateStoryPerformance({
    stories,
    purchases,
    slotUnlockCounts,
    couponLookup,
}) {
    const storyMap = new Map()
    const monthlyMap = new Map()

    let totalStoryViews = 0
    let totalChapters = 0
    let publishedStories = 0
    let draftStories = 0
    let flaggedStoriesCount = 0
    let totalSlotUnlocks = 0

    for (const story of stories) {
        const storyId = story._id.toString()
        const viewsCount = Number(story.viewsCount || 0)
        const chaptersCount = Number(story.chaptersCount || 0)
        const slotUnlocksCount = slotUnlockCounts.get(storyId) || 0

        totalStoryViews += viewsCount
        totalChapters += chaptersCount
        totalSlotUnlocks += slotUnlocksCount

        if (story.status === STORY_STATUS.PUBLISHED) {
            publishedStories += 1
        } else if (story.status === STORY_STATUS.DRAFT) {
            draftStories += 1
        }

        if (story.isFlaggedForReview) {
            flaggedStoriesCount += 1
        }

        storyMap.set(storyId, {
            id: storyId,
            title: story.title,
            slug: story.slug,
            status: story.status || STORY_STATUS.DRAFT,
            viewsCount,
            chaptersCount,
            price: Number(story.price || 0),
            discountPercent: Number(story.discountPercent || 0),
            isFreePreview: Boolean(story.isFreePreview),
            isPlatformStory: Boolean(story.isPlatformStory),
            isFeatured: Boolean(story.isFeatured),
            reportCount: Number(story.reportCount || 0),
            isFlaggedForReview: Boolean(story.isFlaggedForReview),
            bundleSalesCount: 0,
            chapterSalesCount: 0,
            totalDirectSales: 0,
            slotUnlocksCount,
            grossRevenueCents: 0,
            writerEarningsCents: 0,
            coupon: couponLookup.get(storyId) || null,
            publishedAt: story.publishedAt
                ? story.publishedAt.toISOString()
                : null,
            updatedAt: story.updatedAt
                ? story.updatedAt.toISOString()
                : null,
        })
    }

    let fulfilledSalesCount = 0
    let bundleSalesCount = 0
    let chapterSalesCount = 0
    let refundedSalesCount = 0
    let grossRevenueCents = 0
    let writerEarningsCents = 0
    let platformShareCents = 0

    const recentTransactions = []

    for (const purchase of purchases) {
        if (!purchase.story) continue

        if (purchase.status === "refunded") {
            refundedSalesCount += 1
            continue
        }

        if (purchase.status !== "fulfilled") {
            continue
        }

        const storyId = purchase.story.toString()
        const storyMetrics = storyMap.get(storyId)
        if (!storyMetrics) continue

        const amountPaidCents = Number(purchase.amountPaid || 0)
        const writerShare = calculateWriterShareCents(
            amountPaidCents,
            storyMetrics.isPlatformStory
        )
        const platformShare = Math.max(0, amountPaidCents - writerShare)
        const isBundle = purchase.purchaseType === "story"

        fulfilledSalesCount += 1
        grossRevenueCents += amountPaidCents
        writerEarningsCents += writerShare
        platformShareCents += platformShare

        storyMetrics.totalDirectSales += 1
        storyMetrics.grossRevenueCents += amountPaidCents
        storyMetrics.writerEarningsCents += writerShare

        if (isBundle) {
            bundleSalesCount += 1
            storyMetrics.bundleSalesCount += 1
        } else {
            chapterSalesCount += 1
            storyMetrics.chapterSalesCount += 1
        }

        const monthKey = resolvePurchaseMonthKey(purchase)
        const existingMonth = monthlyMap.get(monthKey) || {
            month: monthKey,
            salesCount: 0,
            bundleCount: 0,
            chapterCount: 0,
            grossCents: 0,
            writerCents: 0,
            platformCents: 0,
        }

        existingMonth.salesCount += 1
        existingMonth.grossCents += amountPaidCents
        existingMonth.writerCents += writerShare
        existingMonth.platformCents += platformShare

        if (isBundle) {
            existingMonth.bundleCount += 1
        } else {
            existingMonth.chapterCount += 1
        }

        monthlyMap.set(monthKey, existingMonth)

        if (recentTransactions.length < RECENT_TRANSACTIONS_LIMIT) {
            recentTransactions.push({
                id: purchase._id.toString(),
                purchaseType: purchase.purchaseType,
                storyId,
                storyTitle: storyMetrics.title,
                storySlug: storyMetrics.slug,
                isPlatformStory: storyMetrics.isPlatformStory,
                chapterNumber: purchase.chapter?.chapterNumber ?? null,
                chapterTitle: purchase.chapter?.title || null,
                buyerName: purchase.user?.name || "Reader",
                buyerUsername: purchase.user?.username || "",
                amountPaidCents,
                writerShareCents: writerShare,
                discountPercent: Number(purchase.discountApplied || 0),
                couponCode: purchase.couponCode || "",
                purchaseMonth: monthKey,
                createdAt: purchase.createdAt
                    ? purchase.createdAt.toISOString()
                    : null,
            })
        }
    }

    const monthlyRevenue = Array.from(monthlyMap.values()).sort((left, right) =>
        right.month.localeCompare(left.month)
    )

    const storyRows = Array.from(storyMap.values())

    return {
        summary: {
            totalStories: storyRows.length,
            publishedStories,
            draftStories,
            totalStoryViews,
            totalChapters,
            flaggedStoriesCount,
            fulfilledSalesCount,
            bundleSalesCount,
            chapterSalesCount,
            refundedSalesCount,
            totalSlotUnlocks,
            grossRevenueCents,
            writerEarningsCents,
            platformShareCents,
        },
        rows: storyRows,
        monthlyRevenue,
        recentTransactions,
    }
}

/**
 * loads full creator analytics for an author across blogs, serialized stories,
 * direct stripe sales, subscription slot unlocks, coupons, and editorial flags.
 *
 * @param {string} authorId — authenticated writer/admin user id
 * @returns {Promise<Object>} complete writer dashboard dataset
 */
export async function getWriterDashboardAnalytics(authorId) {
    await connectToDatabase()

    const [
        blogs,
        stories,
        coupons,
        freePreviewQuota,
    ] = await Promise.all([
        Blog.find({ author: authorId })
            .select("title slug status viewsCount readTimeMinutes revisionNote reportCount isFlaggedForReview removalReason publishedAt updatedAt createdAt")
            .sort({ updatedAt: -1 })
            .lean(),
        Story.find({ author: authorId })
            .select("title slug status viewsCount chaptersCount price discountPercent isFreePreview isPlatformStory isFeatured reportCount isFlaggedForReview publishedAt updatedAt createdAt")
            .sort({ updatedAt: -1 })
            .lean(),
        Coupon.find({ author: authorId })
            .select("story code discountPercent usedBy isActive expiresAt")
            .lean(),
        checkFreePreviewQuota(authorId),
    ])

    const storyIds = stories.map((story) => story._id)

    let purchases = []
    let slotAggregations = []

    if (storyIds.length > 0) {
        [
            purchases,
            slotAggregations,
        ] = await Promise.all([
            Purchase.find({
                story: { $in: storyIds },
                status: { $in: ["fulfilled", "refunded"] },
            })
                .select("user story chapter purchaseType amountPaid couponCode discountApplied status purchaseMonth createdAt")
                .populate("user", "name username")
                .populate("chapter", "title chapterNumber")
                .sort({ createdAt: -1 })
                .lean(),
            Subscription.aggregate([
                {
                    $match: {
                        "slotEntries.story": { $in: storyIds },
                    },
                },
                {
                    $unwind: "$slotEntries",
                },
                {
                    $match: {
                        "slotEntries.story": { $in: storyIds },
                    },
                },
                {
                    $group: {
                        _id: "$slotEntries.story",
                        unlockCount: { $sum: 1 },
                    },
                },
            ]),
        ])
    }

    const slotUnlockCounts = new Map()
    for (const entry of slotAggregations) {
        if (entry._id) {
            slotUnlockCounts.set(entry._id.toString(), Number(entry.unlockCount || 0))
        }
    }

    const couponLookup = buildCouponLookup(coupons)
    const blogAnalytics = summarizeAuthorBlogs(blogs)
    const storyAnalytics = aggregateStoryPerformance({
        stories,
        purchases,
        slotUnlockCounts,
        couponLookup,
    })

    return {
        overview: {
            totalViews: blogAnalytics.totalViews + storyAnalytics.summary.totalStoryViews,
            blogViews: blogAnalytics.totalViews,
            storyViews: storyAnalytics.summary.totalStoryViews,
            totalPublishedContent:
                blogAnalytics.statusCounts[BLOG_STATUS.PUBLISHED]
                + storyAnalytics.summary.publishedStories,
            totalWorks: blogAnalytics.totalCount + storyAnalytics.summary.totalStories,
            freePreviewQuota,
        },
        blogs: blogAnalytics,
        stories: storyAnalytics,
    }
}
