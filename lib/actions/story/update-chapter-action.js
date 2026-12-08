/**
 * update chapter server action — lib/actions/story/update-chapter-action.js
 *
 * updates an existing chapter and re-encrypts the manuscript.
 */

"use server"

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

/* extend shared chapter schema with target chapter id */
const updateChapterSchema = chapterSchema.extend({
    chapterId: objectIdSchema,
})

/**
 * updates an existing chapter.
 */
export const updateChapterAction = createAction({
    allowedRoles: AUTHOR_ROLES,
    schema: updateChapterSchema,
    revalidationTags: ({ data }) => [
        "stories",
        `chapter-${data.chapterId}`,
    ],
    errorMessage: "failed to update chapter. please try again.",
    handler: async ({ data, session }) => {
        const {
            chapterId,
            title,
            chapterNumber,
            content,
            isFree,
            status,
        } = data

        const chapter = await Chapter.findById(chapterId).populate("story")

        if (!chapter) {
            throw new Error("chapter not found")
        }

        const isAuthor = chapter.story.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to update this chapter")
        }

        const previousStatus = chapter.status
        const parentStoryId = chapter.story._id.toString()

        /* check if chapter number was changed and if it collides */
        if (chapterNumber !== chapter.chapterNumber) {
            const conflict = await Chapter.findOne({
                story: parentStoryId,
                chapterNumber,
                _id: { $ne: chapterId },
            })

            if (conflict) {
                throw new Error(`chapter ${chapterNumber} already exists in this story`, {
                    cause: {
                        chapterNumber: [`chapter ${chapterNumber} already exists in this story`],
                    },
                })
            }
        }

        const { words, minutes } = calculateReadingMetrics(content)
        const { cipherText, iv, authTag } = encryptStoryContent(content)

        chapter.title = title
        chapter.chapterNumber = chapterNumber
        chapter.content = cipherText
        chapter.iv = iv
        chapter.authTag = authTag
        chapter.wordCount = words
        chapter.readTimeMinutes = minutes
        chapter.isFree = isFree || (chapter.story.isFreePreview && chapterNumber === 1)
        chapter.status = status

        await chapter.save()

        if (
            previousStatus !== CHAPTER_STATUS.PUBLISHED &&
            chapter.status === CHAPTER_STATUS.PUBLISHED &&
            chapter.story?.status === STORY_STATUS.PUBLISHED
        ) {
            try {
                await notifyFollowersOfPublishedChapter({
                    story: chapter.story,
                    chapter,
                    actorId: session.userId,
                })
            } catch (notifyError) {
                console.error("notification dispatch failed:", notifyError)
            }
        }

        return {
            redirectTo: `/write/stories/${parentStoryId}`,
        }
    },
})
