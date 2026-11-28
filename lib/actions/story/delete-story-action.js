/**
 * delete story server action — lib/actions/story/delete-story-action.js
 *
 * removes a story and all attached chapters inside a transaction.
 */

"use server"

import { z } from "zod"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const deleteStorySchema = z.object({
    storyId: objectIdSchema,
})

const handleDeleteStory = createAction({
    allowedRoles: ["writer", "admin"],
    schema: deleteStorySchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "stories",
        "my-stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to delete story. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const { storyId } = data
        const txOptions = dbSession ? { session: dbSession } : {}

        const story = await Story.findById(storyId, null, txOptions)

        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to delete this story")
        }

        /* delete all chapters and the story atomically */
        await Chapter.deleteMany({ story: storyId }, txOptions)
        await Story.findByIdAndDelete(storyId, txOptions)

        return actionSuccess("story deleted successfully", {
            storyId,
        })
    },
})

/**
 * removes a story and all attached chapters.
 *
 * @param {FormData|Object} input — payload containing storyId
 * @returns {Promise<Object>} unified action response
 */
export async function deleteStoryAction(input) {
    return handleDeleteStory(input)
}
