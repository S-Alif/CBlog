/**
 * story and chapter access verification — lib/story/access.js
 *
 * determines whether a reader has clearance to read a chapter.
 * checks: author ownership, staff role, free chapters, purchases, and subscription slots.
 */

import connectToDatabase from "@/lib/db/connect"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import { REPORT_ESCALATION_THRESHOLD } from "@/lib/report/validation"

/**
 * checks db for a fulfilled story or chapter purchase by this user.
 *
 * @param {string} userId
 * @param {string} storyId
 * @param {string} [chapterId]
 * @returns {Promise<boolean>}
 */
async function hasPurchasedAccess(userId, storyId, chapterId) {
    if (!userId) return false

    await connectToDatabase()

    /* full story purchase grants access to all chapters */
    const storyPurchase = await Purchase.findOne({
        user: userId,
        story: storyId,
        purchaseType: "story",
        status: "fulfilled",
    }).lean()

    if (storyPurchase) return true

    /* single chapter purchase */
    if (chapterId) {
        const chapterPurchase = await Purchase.findOne({
            user: userId,
            chapter: chapterId,
            purchaseType: "chapter",
            status: "fulfilled",
        }).lean()

        if (chapterPurchase) return true
    }

    return false
}

/**
 * checks if the reader has an active subscription with a slot covering this story/chapter.
 *
 * @param {string} userId
 * @param {string} storyId
 * @param {number} chapterNumber
 * @param {boolean} isShortStory — true if total chapters ≤ 3
 * @returns {Promise<boolean>}
 */
async function hasSubscriptionAccess(userId, storyId, chapterNumber, isShortStory) {
    if (!userId) return false

    await connectToDatabase()

    const subscription = await Subscription.findOne({
        user: userId,
        status: { $in: ["active", "trialing", "past_due"] },
    }).lean()

    if (!subscription) return false

    /* check if this story was unlocked with a slot this period */
    const slotEntry = subscription.slotEntries?.find(
        (entry) => entry.story?.toString() === storyId
    )

    if (!slotEntry) return false

    if (isShortStory) {
        /* full story unlocked — all chapters accessible */
        return true
    }

    /* long story — only specific chapters are unlocked */
    return slotEntry.chaptersUnlocked?.includes(chapterNumber) ?? false
}

/**
 * verifies access permissions for an individual chapter.
 * now performs actual db lookups for purchases and subscription.
 *
 * @param {Object} params — evaluation context
 * @param {Object} params.chapter — chapter mongoose document or plain object
 * @param {Object} params.story — parent story document
 * @param {string} [params.userId] — authenticated user id
 * @param {string} [params.userRole] — authenticated user role
 * @returns {Promise<{ hasAccess: boolean, accessType: string, chapterPrice: number }>} access result
 */
export async function checkChapterAccess({
    chapter,
    story,
    userId,
    userRole,
}) {
    const isAuthor = Boolean(userId && story?.author && userId === story.author.toString())
    const isStaff = ["admin", "moderator", "editor"].includes(userRole)
    const isFreeChapter = Boolean(chapter?.isFree || (story?.isFreePreview && chapter?.chapterNumber === 1))

    const chapterPrice = typeof chapter?.price === "number" && chapter.price > 0
        ? chapter.price
        : 0.50

    /* author always has full access */
    if (isAuthor) {
        return {
            hasAccess: true,
            accessType: "author",
            chapterPrice,
        }
    }

    /* staff only gain automatic access to stories escalated by >= 5 unique reports */
    const isFlaggedStory = Boolean(
        story?.isFlaggedForReview ||
        (story?.reportCount || 0) >= REPORT_ESCALATION_THRESHOLD
    )

    if (isStaff && isFlaggedStory) {
        return {
            hasAccess: true,
            accessType: "staff",
            chapterPrice,
        }
    }

    /* free chapter — no payment needed */
    if (isFreeChapter) {
        return {
            hasAccess: true,
            accessType: "free",
            chapterPrice: 0,
        }
    }

    /* check purchase record in db */
    const purchased = await hasPurchasedAccess(
        userId,
        story?._id?.toString() || story?.id,
        chapter?._id?.toString() || chapter?.id
    )

    if (purchased) {
        return {
            hasAccess: true,
            accessType: "purchased",
            chapterPrice,
        }
    }

    /* check subscription slot */
    const totalPublishedChapters = story?.chaptersCount || 0
    const isShortStory = totalPublishedChapters <= 3

    const subscribed = await hasSubscriptionAccess(
        userId,
        story?._id?.toString() || story?.id,
        chapter?.chapterNumber,
        isShortStory
    )

    if (subscribed) {
        return {
            hasAccess: true,
            accessType: "subscription",
            chapterPrice,
        }
    }

    /* locked — reader needs to purchase or use a subscription slot */
    return {
        hasAccess: false,
        accessType: "locked",
        chapterPrice,
    }
}
