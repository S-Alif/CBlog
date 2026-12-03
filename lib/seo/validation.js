/**
 * seo & opengraph validation schemas — lib/seo/validation.js
 *
 * zod schemas for platform page metadata overrides and strict external
 * http/https share image url validation shared with writer content schemas.
 */

import { z } from "zod"
import { MANAGED_SEO_ROUTES, SEO_DEFAULTS } from "@/lib/constants/seo"

/**
 * validates whether a string is a properly formed http or https url.
 *
 * @param {string} value — candidate url string
 * @returns {boolean} true if valid http/https url
 */
export function isValidHttpUrl(value) {
    try {
        const parsed = new URL(value)
        return parsed.protocol === "https:" || parsed.protocol === "http:"
    } catch {
        return false
    }
}

/**
 * reusable writer share image validator enforcing external http/https urls only.
 */
export const externalShareImageSchema = z
    .string()
    .trim()
    .refine(
        (value) => value === "" || isValidHttpUrl(value),
        { message: "share image must be a valid external http or https url" }
    )
    .optional()
    .or(z.literal(""))

/**
 * validates platform og image reference (relative /uploads/ path or http/https url).
 *
 * @param {string} value — candidate image path or url
 * @returns {boolean} true when valid or empty
 */
function isValidPlatformOgImage(value) {
    if (!value) return true
    if (value.startsWith("/uploads/")) return true
    return isValidHttpUrl(value)
}

/**
 * validates canonical url override (relative "/" path or full http/https url).
 *
 * @param {string} value — candidate canonical value
 * @returns {boolean} true when valid or empty
 */
function isValidCanonicalOverride(value) {
    if (!value) return true
    if (value.startsWith("/")) return true
    return isValidHttpUrl(value)
}

/**
 * coerces multipart formdata checkbox strings ("on", "true") or booleans cleanly.
 */
const formCheckboxBoolean = z.preprocess(
    (value) => value === true || value === "true" || value === "on",
    z.boolean()
)

/**
 * validation schema for admin/curator page metadata updates.
 */
export const upsertPageSeoSchema = z.object({
    routePath: z.enum(MANAGED_SEO_ROUTES, {
        message: "invalid platform route selected",
    }),
    title: z
        .string()
        .trim()
        .min(2, { message: "meta title must be at least 2 characters" })
        .max(SEO_DEFAULTS.TITLE_MAX_CHARS, {
            message: `meta title cannot exceed ${SEO_DEFAULTS.TITLE_MAX_CHARS} characters`,
        }),
    description: z
        .string()
        .trim()
        .min(10, { message: "meta description must be at least 10 characters" })
        .max(SEO_DEFAULTS.DESCRIPTION_MAX_CHARS, {
            message: `meta description cannot exceed ${SEO_DEFAULTS.DESCRIPTION_MAX_CHARS} characters`,
        }),
    ogImageUrl: z
        .string()
        .trim()
        .refine(isValidPlatformOgImage, {
            message: "og image must be an uploaded /uploads/ path or valid http/https url",
        })
        .optional()
        .default(""),
    canonicalUrl: z
        .string()
        .trim()
        .refine(isValidCanonicalOverride, {
            message: "canonical url must start with / or be a valid http/https url",
        })
        .optional()
        .default(""),
    clearOgImage: formCheckboxBoolean.default(false),
    noIndex: formCheckboxBoolean.default(false),
})
