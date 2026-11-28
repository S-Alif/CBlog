/**
 * update story pricing server action — lib/actions/story/update-story-pricing-action.js
 *
 * updates story pricing, free preview flag, and optionally updates all paid chapter prices.
 */

"use server"

import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { checkFreePreviewQuota } from "@/lib/story/pricing"
import { storyPricingSchema } from "@/lib/story/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/* extend shared pricing schema with target story id */
const updateStoryPricingSchema = storyPricingSchema.extend({
    storyId: objectIdSchema,
})

const handleUpdateStoryPricing = createAction({
    allowedRoles: ["writer", "admin"],
    schema: updateStoryPricingSchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to update story pricing. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const {
            storyId,
            isFreePreview,
            defaultChapterPrice,
            discountPercent,
            applyToAllChapters,
        } = data
        const txOptions = dbSession ? { session: dbSession } : {}

        const story = await Story.findById(storyId, null, txOptions)

        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to configure pricing for this story")
        }

        /* enforce free preview quota */
        if (isFreePreview && !story.isFreePreview) {
            const quota = await checkFreePreviewQuota(session.userId, storyId)
            if (!quota.canSetFreePreview) {
                throw new Error("you have already used your 2 free preview story slots", {
                    cause: {
                        isFreePreview: ["you have already used your 2 free preview story slots"],
                    },
                })
            }
        }

        /* optionally update all paid chapter prices */
        if (applyToAllChapters) {
            await Chapter.updateMany(
                {
                    story: storyId,
                    chapterNumber: { $gt: 1 },
                },
                {
                    $set: { price: defaultChapterPrice },
                },
                txOptions
            )
        }

        story.isFreePreview = isFreePreview
        story.discountPercent = discountPercent
        await story.save(txOptions)

        return actionSuccess("pricing and access settings updated successfully")
    },
})

/**
 * updates story pricing, free preview status, and applies chapter price updates.
 *
 * @param {Object} input — validated pricing payload including storyId
 * @returns {Promise<Object>} unified action response
 */
export async function updateStoryPricingAction(input) {
    return handleUpdateStoryPricing(input)
}
