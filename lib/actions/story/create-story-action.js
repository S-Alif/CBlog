/**
 * create story server action — lib/actions/story/create-story-action.js
 *
 * creates a new serialized story and enforces the 2 free-preview quota.
 */

"use server"

import Story from "@/lib/db/models/story"
import { storySchema } from "@/lib/story/validation"
import { AUTHOR_ROLES, PERMISSIONS, hasPermission } from "@/lib/constants/roles"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { slugifyTitle } from "@/lib/utils/content"
import { createAction } from "@/lib/actions/create-action"

/**
 * creates a new serialized story.
 */
export const createStoryAction = createAction({
    allowedRoles: AUTHOR_ROLES,
    schema: storySchema,
    revalidationTags: ["stories", "my-stories"],
    errorMessage: "failed to create story. please try again.",
    handler: async ({ data, session }) => {
        const {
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

        const allowPlatformStory = Boolean(
            isPlatformStory && hasPermission(session.roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)
        )
        const allowFeaturedPick = Boolean(
            isFeatured && hasPermission(session.roles, PERMISSIONS.FEATURE_STORY)
        )

        /* enforce quota: max 2 free preview stories per writer (platform stories are exempt) */
        if (isFreePreview && !allowPlatformStory) {
            const freePreviewCount = await Story.countDocuments({
                author: session.userId,
                isFreePreview: true,
                isPlatformStory: false,
            })

            if (freePreviewCount >= PRICING_CONSTANTS.MAX_FREE_PREVIEW_STORIES) {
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
            isPlatformStory: allowPlatformStory,
            isFeatured: allowFeaturedPick,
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
