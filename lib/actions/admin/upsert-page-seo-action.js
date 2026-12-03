/**
 * upsert page seo server action — lib/actions/admin/upsert-page-seo-action.js
 *
 * saves admin/curator metadata overrides and optional uploaded opengraph
 * branding images for platform routes, then purges seo and sitemap caches.
 */

"use server"

import PageMeta from "@/lib/db/models/page-meta"
import { PERMISSIONS } from "@/lib/constants/roles"
import { SEO_IMAGE_UPLOAD } from "@/lib/constants/content"
import { SEO_CACHE_TAGS } from "@/lib/constants/seo"
import { upsertPageSeoSchema } from "@/lib/seo/validation"
import { saveUploadedImage } from "@/lib/utils/upload"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * creates or updates per-page metadata and platform og image for a static route.
 */
export const upsertPageSeoAction = createAction({
    requiredPermissions: [PERMISSIONS.MANAGE_PLATFORM_SEO],
    schema: upsertPageSeoSchema,
    revalidationTags: [
        SEO_CACHE_TAGS.PAGE_SEO,
        SEO_CACHE_TAGS.SITEMAP,
    ],
    errorMessage: "failed to update page seo settings. please try again.",
    handler: async ({ data, session, formData }) => {
        const {
            routePath,
            title,
            description,
            ogImageUrl,
            canonicalUrl,
            clearOgImage,
            noIndex,
        } = data

        const existingRecord = await PageMeta.findOne({ routePath }).lean()
        const routeFilePrefix = routePath === "/" ? "home" : routePath.slice(1)

        const uploadedImageFile = formData?.get("ogImageFile")
        const uploadedOgPath = await saveUploadedImage({
            file: uploadedImageFile,
            subfolder: "seo",
            filePrefix: routeFilePrefix,
            rules: SEO_IMAGE_UPLOAD,
            fieldName: "ogImageFile",
        })

        let nextOgImage = existingRecord?.ogImage || ""
        if (clearOgImage) {
            nextOgImage = ""
        } else if (uploadedOgPath) {
            nextOgImage = uploadedOgPath
        } else if (ogImageUrl) {
            nextOgImage = ogImageUrl
        }

        const updatedMeta = await PageMeta.findOneAndUpdate(
            { routePath },
            {
                $set: {
                    routePath,
                    title,
                    description,
                    ogImage: nextOgImage,
                    canonicalUrl: canonicalUrl || "",
                    noIndex: Boolean(noIndex),
                    updatedBy: session.userId,
                },
            },
            {
                upsert: true,
                returnDocument: "after",
                runValidators: true,
                setDefaultsOnInsert: true,
            }
        ).lean()

        return actionSuccess("page seo settings saved successfully.", {
            routePath: updatedMeta.routePath,
            ogImage: updatedMeta.ogImage || "",
        })
    },
})
