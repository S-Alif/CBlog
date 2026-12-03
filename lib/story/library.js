/**
 * reader library query helpers — lib/story/library.js
 *
 * loads a user's fulfilled full-story bundles, individual chapter unlocks,
 * and active monthly subscription details for homepage, profile, and story paywalls.
 */

import connectToDatabase from "@/lib/db/connect"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import "@/lib/db/models/story"
import "@/lib/db/models/chapter"

const ACTIVE_SUBSCRIPTION_STATUSES = [
    "active",
    "trialing",
    "past_due",
]

/**
 * serializes active subscription slot metadata for safe server/client rendering.
 *
 * @param {Object|null} subscription — subscription document
 * @returns {Object|null} normalized subscription summary or null
 */
function serializeSubscriptionSummary(subscription) {
    if (!subscription) return null

    const slotsLimit = PRICING_CONSTANTS.SUBSCRIPTION_MONTHLY_SLOTS
    const slotsUsed = subscription.slotsUsedThisPeriod || 0

    return {
        status: subscription.status,
        slotsUsed,
        slotsLimit,
        slotsRemaining: Math.max(0, slotsLimit - slotsUsed),
        currentPeriodEnd: subscription.currentPeriodEnd
            ? subscription.currentPeriodEnd.toISOString()
            : null,
        cancelAtPeriodEnd: Boolean(subscription.cancelAtPeriodEnd),
    }
}

/**
 * fetches all unlocked stories, chapters, and active pass details owned by the user.
 *
 * @param {string} userId — authenticated user id
 * @returns {Promise<{ storyPurchases: Array<Object>, chapterPurchases: Array<Object>, subscriptionSlots: Array<Object>, subscription: Object|null, totalUnlockedCount: number }>} reader library summary
 */
export async function getUserLibrary(userId) {
    if (!userId) {
        return {
            storyPurchases: [],
            chapterPurchases: [],
            subscriptionSlots: [],
            subscription: null,
            totalUnlockedCount: 0,
        }
    }

    await connectToDatabase()

    const [purchases, subscription] = await Promise.all([
        Purchase.find({
            user: userId,
            status: "fulfilled",
        })
            .populate("story", "title slug genres isPlatformStory isFeatured chaptersCount status")
            .populate("chapter", "title chapterNumber")
            .sort({ createdAt: -1 })
            .lean(),
        Subscription.findOne({
            user: userId,
            status: { $in: ACTIVE_SUBSCRIPTION_STATUSES },
        })
            .populate("slotEntries.story", "title slug genres isPlatformStory isFeatured chaptersCount status")
            .lean(),
    ])

    const storyPurchases = []
    const chapterPurchases = []

    for (const purchase of purchases) {
        if (!purchase.story) continue

        if (purchase.purchaseType === "story") {
            storyPurchases.push(purchase)
        } else if (purchase.purchaseType === "chapter" && purchase.chapter) {
            chapterPurchases.push(purchase)
        }
    }

    const subscriptionSlots = (subscription?.slotEntries || []).filter(
        (entry) => Boolean(entry.story)
    )

    return {
        storyPurchases,
        chapterPurchases,
        subscriptionSlots,
        subscription: serializeSubscriptionSummary(subscription),
        totalUnlockedCount:
            storyPurchases.length + chapterPurchases.length + subscriptionSlots.length,
    }
}

/**
 * fetches the active user's pass status and slot unlocks for a specific story.
 *
 * @param {string|undefined} userId — authenticated user id
 * @param {string} storyId — target story identifier
 * @returns {Promise<{ hasActivePass: boolean, slotsRemaining: number, slotsLimit: number, isStorySlotUnlocked: boolean, chaptersUnlocked: number[] }>} story subscription status
 */
export async function getStorySubscriptionStatus(userId, storyId) {
    const slotsLimit = PRICING_CONSTANTS.SUBSCRIPTION_MONTHLY_SLOTS

    if (!userId) {
        return {
            hasActivePass: false,
            slotsRemaining: 0,
            slotsLimit,
            isStorySlotUnlocked: false,
            chaptersUnlocked: [],
        }
    }

    await connectToDatabase()

    const subscription = await Subscription.findOne({
        user: userId,
        status: { $in: ACTIVE_SUBSCRIPTION_STATUSES },
    }).lean()

    if (!subscription) {
        return {
            hasActivePass: false,
            slotsRemaining: 0,
            slotsLimit,
            isStorySlotUnlocked: false,
            chaptersUnlocked: [],
        }
    }

    const matchingSlot = (subscription.slotEntries || []).find(
        (entry) => entry.story?.toString() === storyId?.toString()
    )

    return {
        hasActivePass: true,
        slotsRemaining: Math.max(0, slotsLimit - (subscription.slotsUsedThisPeriod || 0)),
        slotsLimit,
        isStorySlotUnlocked: Boolean(matchingSlot),
        chaptersUnlocked: matchingSlot?.chaptersUnlocked || [],
    }
}
