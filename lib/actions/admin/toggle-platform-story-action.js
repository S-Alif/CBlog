/**
 * toggle platform story server action — lib/actions/admin/toggle-platform-story-action.js
 *
 * allows administrators to mark or unmark a story as platform-owned
 * (100% platform revenue, subscription preview only).
 */

"use server"

import Story from "@/lib/db/models/story"
import { adminStoryIdSchema } from "@/lib/story/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * toggles the platform-owned flag on a story.
 */
export const togglePlatformStoryAction = createAction({
    requiredPermissions: [PERMISSIONS.PUBLISH_PLATFORM_STORY],
    schema: adminStoryIdSchema,
    revalidationTags: ({ data }) => [
        "stories",
        "platform-picks",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to update platform ownership. please try again.",
    handler: async ({ data }) => {
        const { storyId } = data
        const story = await Story.findById(storyId)

        if (!story) {
            throw new Error("story not found")
        }

        story.isPlatformStory = !story.isPlatformStory
        await story.save()

        return actionSuccess(
            story.isPlatformStory
                ? "story marked as platform-owned original"
                : "story reverted to standard writer split",
            {
                isPlatformStory: story.isPlatformStory,
            }
        )
    },
})
