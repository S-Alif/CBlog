/**
 * shared content utilities — lib/utils/content.js
 *
 * slug generation and reading metric helpers shared across blog and story actions.
 */

import crypto from "crypto"

/**
 * generates a clean url-friendly slug with a random hex suffix.
 *
 * @param {string} text — raw title string
 * @returns {string} unique url slug
 */
export function slugifyTitle(text) {
    const baseSlug = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "")
        .slice(0, 80)

    const randomSuffix = crypto.randomBytes(3).toString("hex")
    return `${baseSlug}-${randomSuffix}`
}

/**
 * calculates approximate word count and reading time in minutes.
 *
 * @param {string} htmlContent — raw html string
 * @returns {{ words: number, minutes: number }} reading metrics
 */
export function calculateReadingMetrics(htmlContent) {
    const plainText = htmlContent.replace(/<[^>]*>/g, " ")
    const words = plainText.trim().split(/\s+/).filter(Boolean).length
    const minutes = Math.max(1, Math.ceil(words / 200))

    return {
        words,
        minutes,
    }
}
