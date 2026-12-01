/**
 * toggle featured story server action — lib/actions/admin/toggle-featured-story-action.js
 *
 * allows administrators to mark or unmark any story as a "platform pick"
 * without altering the writer's 70/30 revenue split.
 */

"use server"

import Story from "@/lib/db/models/story"
import { adminStoryIdSchema } from "@/lib/story/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * toggles the "platform pick" featured flag on a story.
 */
export const toggleFeaturedStoryAction = createAction({
    requiredPermissions: [PERMISSIONS.FEATURE_STORY],
    schema: adminStoryIdSchema,
    revalidationTags: ({ data }) => [
        "stories",
        "platform-picks",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to update featured status. please try again.",
    handler: async ({ data }) => {
        const { storyId } = data
        const story = await Story.findById(storyId)

        if (!story) {
            throw new Error("story not found")
        }

        story.isFeatured = !story.isFeatured
        await story.save()

        return actionSuccess(
            story.isFeatured
                ? "story marked as a platform pick"
                : "story removed from platform picks",
            {
                isFeatured: story.isFeatured,
            }
        )
    },
})
