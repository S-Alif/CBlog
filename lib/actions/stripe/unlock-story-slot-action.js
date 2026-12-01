/**
 * unlock story slot server action — lib/actions/stripe/unlock-story-slot-action.js
 *
 * allows an active monthly subscriber to spend 1 of their 3 monthly slots
 * to unlock either a full short story (<=3 chapters) or the next 3 unread
 * paid chapters of a longer writer story.
 */

"use server"

import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import Subscription from "@/lib/db/models/subscription"
import { unlockStorySlotSchema } from "@/lib/stripe/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * redeems one subscription story slot on a non-platform serialized story.
 */
export const unlockStorySlotAction = createAction({
    requiredPermissions: [PERMISSIONS.SUBSCRIBE_PLATFORM],
    schema: unlockStorySlotSchema,
    revalidationTags: ["stories", "story"],
    errorMessage: "failed to redeem subscription slot. please try again.",
    handler: async ({ data, session }) => {
        const { storyId } = data

        const story = await Story.findById(storyId).lean()
        if (!story || story.status !== "published") {
            throw new Error("story not found or not published")
        }

        if (story.isPlatformStory) {
            throw new Error("platform originals require a purchase — subscription grants preview only")
        }

        const subscription = await Subscription.findOne({
            user: session.userId,
            status: { $in: ["active", "trialing", "past_due"] },
        })

        if (!subscription) {
            throw new Error("no active monthly pass found on this account")
        }

        const slotsLimit = PRICING_CONSTANTS.SUBSCRIPTION_MONTHLY_SLOTS
        if ((subscription.slotsUsedThisPeriod || 0) >= slotsLimit) {
            throw new Error("you have used all 3 story slots for this billing period")
        }

        const publishedChapters = await Chapter.find({
            story: storyId,
            status: "published",
        })
            .select("chapterNumber isFree")
            .sort({ chapterNumber: 1 })
            .lean()

        if (publishedChapters.length === 0) {
            throw new Error("this story has no published chapters to unlock yet")
        }

        const isShortStory = publishedChapters.length <= PRICING_CONSTANTS.SHORT_STORY_CHAPTER_LIMIT
        const existingEntry = subscription.slotEntries.find(
            (entry) => entry.story?.toString() === storyId
        )

        let newlyUnlockedChapters = []

        if (isShortStory) {
            if (existingEntry) {
                throw new Error("this full story is already unlocked on your monthly pass")
            }

            subscription.slotEntries.push({
                story: story._id,
                unlockedAt: new Date(),
                chaptersUnlocked: [],
            })
            newlyUnlockedChapters = publishedChapters.map((chapter) => chapter.chapterNumber)
        } else {
            const alreadyUnlockedSet = new Set(existingEntry?.chaptersUnlocked || [])

            /* unlock next 3 paid chapters not yet opened via this subscription */
            const candidateChapters = publishedChapters
                .filter((chapter) => {
                    const isFreePreviewChapter = chapter.isFree || (story.isFreePreview && chapter.chapterNumber === 1)
                    return !isFreePreviewChapter && !alreadyUnlockedSet.has(chapter.chapterNumber)
                })
                .slice(0, PRICING_CONSTANTS.SUBSCRIPTION_MONTHLY_SLOTS)
                .map((chapter) => chapter.chapterNumber)

            if (candidateChapters.length === 0) {
                throw new Error("all chapters in this story are already unlocked on your pass")
            }

            if (existingEntry) {
                existingEntry.chaptersUnlocked = [
                    ...new Set([
                        ...(existingEntry.chaptersUnlocked || []),
                        ...candidateChapters,
                    ]),
                ].sort((a, b) => a - b)
            } else {
                subscription.slotEntries.push({
                    story: story._id,
                    unlockedAt: new Date(),
                    chaptersUnlocked: candidateChapters,
                })
            }

            newlyUnlockedChapters = candidateChapters
        }

        subscription.slotsUsedThisPeriod = (subscription.slotsUsedThisPeriod || 0) + 1
        await subscription.save()

        return actionSuccess(
            isShortStory
                ? "Full story unlocked with 1 Monthly Pass slot!"
                : `Unlocked chapters ${newlyUnlockedChapters.join(", ")} with 1 Monthly Pass slot!`,
            {
                unlockedChapters: newlyUnlockedChapters,
                slotsRemaining: Math.max(0, slotsLimit - subscription.slotsUsedThisPeriod),
            }
        )
    },
})
