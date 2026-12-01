/**
 * story pricing and revenue calculations — lib/story/pricing.js
 *
 * calculates chapter sum, 15% full-purchase discount, and the 70/30 revenue split
 * between author and platform.
 */

import Story from "@/lib/db/models/story"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"

/**
 * calculates story bundle pricing, discounts, and revenue distributions.
 * platform stories route 100% revenue to platform; writer stories use a 70/30 split.
 *
 * @param {Array<Object>} chapters — list of chapter objects
 * @param {boolean} isFreePreview — whether chapter 1 is free
 * @param {number} [customDiscountPercent=15] — full purchase discount percentage
 * @param {boolean} [isPlatformStory=false] — whether story is platform-owned
 * @returns {Object} detailed pricing breakdown
 */
export function calculateStoryPricing(
    chapters = [],
    isFreePreview = false,
    customDiscountPercent = PRICING_CONSTANTS.DEFAULT_BUNDLE_DISCOUNT_PERCENT,
    isPlatformStory = false
) {
    const defaultChapterPrice = isPlatformStory
        ? PRICING_CONSTANTS.DEFAULT_PLATFORM_CHAPTER_PRICE
        : PRICING_CONSTANTS.DEFAULT_WRITER_CHAPTER_PRICE

    let chaptersSum = 0
    let freeChaptersCount = 0
    let paidChaptersCount = 0

    chapters.forEach((chapter) => {
        const isChapterFree = chapter.isFree || (isFreePreview && chapter.chapterNumber === 1)

        if (isChapterFree) {
            freeChaptersCount += 1
        } else {
            paidChaptersCount += 1
            const price = typeof chapter.price === "number" && chapter.price > 0
                ? chapter.price
                : defaultChapterPrice
            chaptersSum += price
        }
    })

    /* round base sum to 2 decimals */
    const baseTotal = Number(chaptersSum.toFixed(2))

    /* 15% discount on buying the complete book at once */
    const discountMultiplier = Math.max(0, 1 - customDiscountPercent / 100)
    const discountedTotal = Number((baseTotal * discountMultiplier).toFixed(2))

    /* platform stories route 100% to platform; writer stories keep 70/30 regardless of featured pick badge */
    const writerShare70 = isPlatformStory
        ? 0
        : Number((discountedTotal * PRICING_CONSTANTS.WRITER_REVENUE_SHARE).toFixed(2))
    const platformShare30 = isPlatformStory
        ? discountedTotal
        : Number((discountedTotal * PRICING_CONSTANTS.PLATFORM_REVENUE_SHARE).toFixed(2))

    return {
        chaptersCount: chapters.length,
        freeChaptersCount,
        paidChaptersCount,
        baseTotal,
        discountPercent: customDiscountPercent,
        discountedTotal,
        writerShare70,
        platformShare30,
        isPlatformStory,
        averageChapterPrice: defaultChapterPrice,
    }
}

/**
 * checks author's current free preview story quota.
 * writers are allowed a maximum of 2 free preview stories.
 *
 * @param {string} authorId — writer user identifier
 * @param {string} [excludeStoryId] — optional story to exclude from count
 * @returns {Promise<{ used: number, total: number, canSetFreePreview: boolean }>} quota status
 */
export async function checkFreePreviewQuota(authorId, excludeStoryId) {
    const query = {
        author: authorId,
        isFreePreview: true,
    }

    if (excludeStoryId) {
        query._id = { $ne: excludeStoryId }
    }

    const used = await Story.countDocuments(query)
    const total = PRICING_CONSTANTS.MAX_FREE_PREVIEW_STORIES

    return {
        used,
        total,
        canSetFreePreview: used < total,
    }
}
