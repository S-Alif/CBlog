/**
 * delete chapter server action — lib/actions/story/delete-chapter-action.js
 *
 * deletes a chapter by id and decrements the parent story chapter count atomically.
 */

"use server"

import { z } from "zod"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

const deleteChapterSchema = z.object({
    chapterId: objectIdSchema,
})

const handleDeleteChapter = createAction({
    allowedRoles: ["writer", "admin"],
    schema: deleteChapterSchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "stories",
        `chapter-${data.chapterId}`,
    ],
    errorMessage: "failed to delete chapter. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const { chapterId } = data
        const txOptions = dbSession ? { session: dbSession } : {}

        const chapter = await Chapter.findById(chapterId, null, txOptions).populate("story")

        if (!chapter) {
            throw new Error("chapter not found")
        }

        const isAuthor = chapter.story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to delete this chapter")
        }

        const parentStoryId = chapter.story._id.toString()

        await Chapter.findByIdAndDelete(chapterId, txOptions)
        await Story.findByIdAndUpdate(
            parentStoryId,
            { $inc: { chaptersCount: -1 } },
            txOptions
        )

        return actionSuccess("chapter deleted successfully", {
            chapterId,
        })
    },
})

/**
 * deletes a chapter by id and decrements the parent story chapter count.
 *
 * @param {FormData|Object} input — payload containing chapterId
 * @returns {Promise<Object>} unified action response
 */
export async function deleteChapterAction(input) {
    return handleDeleteChapter(input)
}
