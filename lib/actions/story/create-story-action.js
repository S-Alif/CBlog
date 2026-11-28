/**
 * create story server action — lib/actions/story/create-story-action.js
 *
 * creates a new serialized story and enforces the 2 free-preview quota.
 */

"use server"

import Story from "@/lib/db/models/story"
import { storySchema } from "@/lib/story/validation"
import { slugifyTitle } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

const handleCreateStory = createAction({
    allowedRoles: ["writer", "admin"],
    schema: storySchema,
    revalidationTags: ["stories", "my-stories"],
    errorMessage: "failed to create story. please try again.",
    handler: async ({ data, session }) => {
        const {
            title,
            synopsis,
            genres,
            isFreePreview,
            metaTitle,
            metaDescription,
            shareImage,
            status,
        } = data

        /* enforce quota: max 2 free preview stories per author */
        if (isFreePreview) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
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

        const uniqueSlug = slugifyTitle(title)

        const newStory = await Story.create({
            title,
            slug: uniqueSlug,
            synopsis,
            author: session.userId,
            status,
            genres: parsedGenres,
            isFreePreview,
            seo: {
                metaTitle: metaTitle || title,
                metaDescription: metaDescription || synopsis.slice(0, 150),
                shareImage: shareImage || "",
            },
            publishedAt: status === "published" ? new Date() : undefined,
        })

        return {
            redirectTo: `/write/stories/${newStory._id.toString()}`,
        }
    },
})

/**
 * creates a new serialized story.
 *
 * @param {Object} input — validated story form payload
 * @returns {Promise<Object>} unified action response or redirects
 */
export async function createStoryAction(input) {
    return handleCreateStory(input)
}
