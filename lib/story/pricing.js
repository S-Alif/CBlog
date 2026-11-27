/**
 * story pricing and revenue calculations — lib/story/pricing.js
 *
 * calculates chapter sum, 15% full-purchase discount, and the 70/30 revenue split
 * between author and platform.
 */

import Story from "@/lib/db/models/story"

/**
 * calculates story bundle pricing, discounts, and revenue distributions.
 *
 * @param {Array<Object>} chapters — list of chapter objects
 * @param {boolean} isFreePreview — whether chapter 1 is free
 * @param {number} [customDiscountPercent=15] — full purchase discount percentage
 * @returns {Object} detailed pricing breakdown
 */
export function calculateStoryPricing(
    chapters = [],
    isFreePreview = false,
    customDiscountPercent = 15
) {
    const defaultChapterPrice = 0.50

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

    /* 70% goes to author, 30% to platform */
    const writerShare70 = Number((discountedTotal * 0.70).toFixed(2))
    const platformShare30 = Number((discountedTotal * 0.30).toFixed(2))

    return {
        chaptersCount: chapters.length,
        freeChaptersCount,
        paidChaptersCount,
        baseTotal,
        discountPercent: customDiscountPercent,
        discountedTotal,
        writerShare70,
        platformShare30,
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
    const total = 2

    return {
        used,
        total,
        canSetFreePreview: used < total,
    }
}
