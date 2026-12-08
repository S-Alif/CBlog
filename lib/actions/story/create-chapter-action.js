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
import {
    CHAPTER_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import { AUTHOR_ROLES, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { calculateReadingMetrics } from "@/lib/utils/content"
import { notifyFollowersOfPublishedChapter } from "@/lib/notification/service"
import { createAction } from "@/lib/actions/create-action"

/* extend shared chapter schema with parent story id */
const createChapterSchema = chapterSchema.extend({
    storyId: objectIdSchema,
})

/**
 * adds a new serialized chapter to a story.
 */
export const createChapterAction = createAction({
    allowedRoles: AUTHOR_ROLES,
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
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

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

        const [createdChapter] = await Chapter.create(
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

        if (status === CHAPTER_STATUS.PUBLISHED && story.status === STORY_STATUS.PUBLISHED) {
            await notifyFollowersOfPublishedChapter({
                story,
                chapter: createdChapter,
                actorId: session.userId,
                dbSession,
            })
        }

        return {
            redirectTo: `/write/stories/${storyId}`,
        }
    },
})
