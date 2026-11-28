/**
 * update story server action — lib/actions/story/update-story-action.js
 *
 * updates an existing story's metadata, genres, seo, and free preview flag.
 */

"use server"

import Story from "@/lib/db/models/story"
import { storySchema } from "@/lib/story/validation"
import { objectIdSchema } from "@/lib/validation/common"
import { createAction } from "@/lib/actions/create-action"

/* extend shared story schema with target story id */
const updateStorySchema = storySchema.extend({
    storyId: objectIdSchema,
})

const handleUpdateStory = createAction({
    allowedRoles: ["writer", "admin"],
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
        const isAdmin = session.role === "admin"

        if (!isAuthor && !isAdmin) {
            throw new Error("unauthorized to edit this story")
        }

        /* verify free preview quota if toggling on */
        if (isFreePreview && !story.isFreePreview) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
                _id: { $ne: storyId },
            })

            if (freePreviewCount >= 2) {
                throw new Error("you can set a maximum of 2 stories as free preview", {
                    cause: {
                        isFreePreview: ["you can set a maximum of 2 stories as free preview"],
                    },
                })
            }
        }

        const parsedGenres = genres
            ? genres.split(",").map((g) => g.trim().toLowerCase()).filter(Boolean)
            : []

        story.title = title
        story.synopsis = synopsis
        story.genres = parsedGenres
        story.isFreePreview = isFreePreview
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

        return {
            redirectTo: `/write/stories/${storyId}`,
        }
    },
})

/**
 * updates an existing story details and seo metadata.
 *
 * @param {Object} input — validated story payload including storyId
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function updateStoryAction(input) {
    return handleUpdateStory(input)
}
