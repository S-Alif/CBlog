/**
 * update story server action — lib/actions/story/update-story-action.js
 *
 * updates an existing story's metadata, genres, seo, and free preview flag.
 */

"use server"

import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { storySchema } from "@/lib/story/validation"
import { objectIdSchema } from "@/lib/validation/common"
import {
    CHAPTER_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import {
    AUTHOR_ROLES,
    PERMISSIONS,
    ROLES,
    hasAnyRole,
    hasPermission,
} from "@/lib/constants/roles"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { notifyFollowersOfPublishedChapter } from "@/lib/notification/service"
import { createAction } from "@/lib/actions/create-action"

/* extend shared story schema with target story id */
const updateStorySchema = storySchema.extend({
    storyId: objectIdSchema,
})

/**
 * updates an existing story details and seo metadata.
 */
export const updateStoryAction = createAction({
    allowedRoles: AUTHOR_ROLES,
    schema: updateStorySchema,
    revalidationTags: ({ data }) => [
        "stories",
        "my-stories",
        `story-${data.storyId}`,
    ],
    errorMessage: "failed to update story. please try again.",
    handler: async ({ data, session }) => {
        const {
            storyId,
            title,
            synopsis,
            genres,
            isFreePreview,
            isPlatformStory,
            isFeatured,
            metaTitle,
            metaDescription,
            shareImage,
            status,
        } = data

        const story = await Story.findById(storyId)

        if (!story) {
            throw new Error("story not found")
        }

        const isAuthor = story.author.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
        const canPublishPlatform = hasPermission(session.roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)
        const canFeature = hasPermission(session.roles, PERMISSIONS.FEATURE_STORY)

        if (!isAuthor && !isAdmin && !(story.isPlatformStory && canPublishPlatform)) {
            throw new Error("unauthorized to edit this story")
        }

        const nextIsPlatformStory = canPublishPlatform ? Boolean(isPlatformStory) : story.isPlatformStory

        /* verify free preview quota if toggling on for non-platform stories */
        if (isFreePreview && !story.isFreePreview && !nextIsPlatformStory) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
                isPlatformStory: false,
                _id: { $ne: storyId },
            })

            if (freePreviewCount >= PRICING_CONSTANTS.MAX_FREE_PREVIEW_STORIES) {
                throw new Error("you can set a maximum of 2 stories as free preview", {
                    cause: {
                        isFreePreview: ["you can set a maximum of 2 stories as free preview"],
                    },
                })
            }
        }

        const previousStatus = story.status
        const parsedGenres = genres
            ? genres.split(",").map((g) => g.trim().toLowerCase()).filter(Boolean)
            : []

        story.title = title
        story.synopsis = synopsis
        story.genres = parsedGenres
        story.isFreePreview = isFreePreview
        if (canPublishPlatform) {
            story.isPlatformStory = Boolean(isPlatformStory)
        }
        if (canFeature) {
            story.isFeatured = Boolean(isFeatured)
        }
        story.status = status
        story.seo = {
            metaTitle: metaTitle || title,
            metaDescription: metaDescription || synopsis.slice(0, 150),
            shareImage: shareImage || "",
        }

        if (status === "published" && !story.publishedAt) {
            story.publishedAt = new Date()
        }

        await story.save()

        if (previousStatus !== STORY_STATUS.PUBLISHED && story.status === STORY_STATUS.PUBLISHED) {
            try {
                const publishedChapters = await Chapter.find({
                    story: story._id,
                    status: CHAPTER_STATUS.PUBLISHED,
                })
                    .sort({ chapterNumber: 1 })
                    .lean()

                for (const publishedChapter of publishedChapters) {
                    await notifyFollowersOfPublishedChapter({
                        story,
                        chapter: publishedChapter,
                        actorId: session.userId,
                    })
                }
            } catch (notifyError) {
                console.error("notification dispatch failed:", notifyError)
            }
        }

        return {
            redirectTo: `/write/stories/${storyId}`,
        }
    },
})
