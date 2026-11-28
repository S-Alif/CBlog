/**
 * create chapter server action — lib/actions/story/create-chapter-action.js
 *
 * adds a new serialized chapter to a story, encrypts its manuscript
 * with aes-256-gcm, and increments the story chapter count atomically.
 */

"use server"

import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { encryptStoryContent } from "@/lib/crypto/encryption"
import { chapterSchema } from "@/lib/story/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { calculateReadingMetrics } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

/* extend shared chapter schema with parent story id */
const createChapterSchema = chapterSchema.extend({
    storyId: objectIdSchema,
})

const handleCreateChapter = createAction({
    allowedRoles: ["writer", "admin"],
    schema: createChapterSchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to create chapter. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const {
            storyId,
            title,
            chapterNumber,
            content,
            isFree,
            status,
        } = data
        const txOptions = dbSession ? { session: dbSession } : {}

        const story = await Story.findById(storyId, null, txOptions)

        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to add chapters to this story")
        }

        /* prevent duplicate chapter numbers within the same story */
        const existingChapter = await Chapter.findOne(
            {
                story: storyId,
                chapterNumber,
            },
            null,
            txOptions
        )

        if (existingChapter) {
            throw new Error(`chapter ${chapterNumber} already exists in this story`, {
                cause: {
                    chapterNumber: [`chapter ${chapterNumber} already exists in this story`],
                },
            })
        }

        const { words, minutes } = calculateReadingMetrics(content)
        const { cipherText, iv, authTag } = encryptStoryContent(content)

        /* chapter 1 is free if the parent story is a free preview story */
        const isChapterFree = isFree || (story.isFreePreview && chapterNumber === 1)

        await Chapter.create(
            [
                {
                    story: storyId,
                    chapterNumber,
                    title,
                    content: cipherText,
                    iv,
                    authTag,
                    wordCount: words,
                    readTimeMinutes: minutes,
                    isFree: isChapterFree,
                    status,
                },
            ],
            txOptions
        )

        await Story.findByIdAndUpdate(
            storyId,
            { $inc: { chaptersCount: 1 } },
            txOptions
        )

        return {
            redirectTo: `/write/stories/${storyId}`,
        }
    },
})

/**
 * adds a new serialized chapter to a story.
 *
 * @param {Object} input — validated chapter payload including storyId
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function createChapterAction(input) {
    return handleCreateChapter(input)
}
