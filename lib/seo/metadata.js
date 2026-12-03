/**
 * seo metadata builder & cache helpers — lib/seo/metadata.js
 *
 * centralizes next.js metadata construction with cached platform page overrides,
 * auto-generated canonical urls, opengraph/twitter cards, and draft noindex guards.
 */

import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import connectToDatabase from "@/lib/db/connect"
import PageMeta from "@/lib/db/models/page-meta"
import {
    PLATFORM_SEO_PAGES,
    SEO_CACHE_TAGS,
    SEO_DEFAULTS,
    getDefaultPageSeo,
} from "@/lib/constants/seo"
import { ROUTES } from "@/lib/constants/routes"

/**
 * fetches and caches all platform page metadata overrides indexed by routePath.
 * returns plain serializable objects compatible with next.js 16 "use cache".
 *
 * @returns {Promise<Object<string, Object>>} map of routePath -> metadata record
 */
export async function getCachedPageMetaMap() {
    "use cache"
    cacheTag(SEO_CACHE_TAGS.PAGE_SEO)
    cacheLife("hours")

    try {
        await connectToDatabase()
        const docs = await PageMeta.find({}).lean()
        const overridesMap = {}

        for (const doc of docs) {
            overridesMap[doc.routePath] = {
                routePath: doc.routePath,
                title: doc.title || "",
                description: doc.description || "",
                ogImage: doc.ogImage || "",
                canonicalUrl: doc.canonicalUrl || "",
                noIndex: Boolean(doc.noIndex),
                updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
            }
        }

        return overridesMap
    } catch {
        return {}
    }
}

/**
 * merges configured platform defaults with stored admin/curator overrides for ui/metadata.
 *
 * @returns {Promise<Array<Object>>} ordered list of platform route seo configurations
 */
export async function getMergedPlatformSeoList() {
    const overridesMap = await getCachedPageMetaMap()

    return PLATFORM_SEO_PAGES.map((pageDef) => {
        const savedOverride = overridesMap[pageDef.routePath]

        return {
            routePath: pageDef.routePath,
            label: pageDef.label,
            descriptionText: pageDef.descriptionText,
            title: savedOverride?.title || pageDef.defaultTitle,
            description: savedOverride?.description || pageDef.defaultDescription,
            ogImage: savedOverride?.ogImage || "",
            canonicalUrl: savedOverride?.canonicalUrl || "",
            noIndex: savedOverride
                ? Boolean(savedOverride.noIndex)
                : Boolean(pageDef.defaultNoIndex),
            updatedAt: savedOverride?.updatedAt || null,
            hasCustomOverride: Boolean(savedOverride),
        }
    })
}

/**
 * returns the configured global fallback opengraph image configured on the homepage.
 *
 * @returns {Promise<string>} image url or empty string
 */
export async function getGlobalFallbackOgImage() {
    const overridesMap = await getCachedPageMetaMap()
    return overridesMap[ROUTES.HOME]?.ogImage || ""
}

/**
 * builds complete next.js metadata for a static/platform route using cached overrides.
 *
 * @param {string} routePath — managed platform route path (e.g. "/", "/subscribe")
 * @returns {Promise<Object>} next.js Metadata object
 */
export async function buildPlatformPageMetadata(routePath) {
    const defaultConfig = getDefaultPageSeo(routePath)
    const overridesMap = await getCachedPageMetaMap()
    const savedOverride = overridesMap[routePath]
    const fallbackOgImage = overridesMap[ROUTES.HOME]?.ogImage || ""

    const resolvedTitle = savedOverride?.title || defaultConfig?.defaultTitle || SEO_DEFAULTS.DEFAULT_TITLE
    const resolvedDescription = savedOverride?.description || defaultConfig?.defaultDescription || SEO_DEFAULTS.DEFAULT_DESCRIPTION
    const resolvedOgImage = savedOverride?.ogImage || fallbackOgImage
    const resolvedCanonical = savedOverride?.canonicalUrl || routePath
    const resolvedNoIndex = savedOverride
        ? Boolean(savedOverride.noIndex)
        : Boolean(defaultConfig?.defaultNoIndex)

    const metadata = {
        title: routePath === ROUTES.HOME
            ? {
                absolute: resolvedTitle,
            }
            : resolvedTitle,
        description: resolvedDescription,
        alternates: {
            canonical: resolvedCanonical,
        },
        openGraph: {
            title: resolvedTitle,
            description: resolvedDescription,
            siteName: SEO_DEFAULTS.SITE_NAME,
            type: SEO_DEFAULTS.DEFAULT_OG_TYPE,
            url: resolvedCanonical,
        },
        twitter: {
            card: SEO_DEFAULTS.TWITTER_CARD,
            title: resolvedTitle,
            description: resolvedDescription,
        },
    }

    if (resolvedOgImage) {
        metadata.openGraph.images = [{ url: resolvedOgImage }]
        metadata.twitter.images = [resolvedOgImage]
    }

    if (resolvedNoIndex) {
        metadata.robots = {
            index: false,
            follow: true,
        }
    }

    return metadata
}

/**
 * builds canonical, opengraph, and twitter metadata for published public content pages.
 * guards unpublished or removed items with noindex and zero sensitive field leakage.
 *
 * @param {Object} params — content metadata inputs
 * @param {boolean} params.isPublished — whether content is publicly visible
 * @param {string} params.fallbackTitle — generic title when content is hidden
 * @param {string} params.title — resolved meta/content title
 * @param {string} params.description — resolved meta/excerpt description
 * @param {string} params.canonicalPath — relative canonical path (e.g. "/blog/my-slug")
 * @param {string} [params.shareImage] — writer-provided external image url
 * @param {string} [params.fallbackOgImage] — platform default og image fallback
 * @param {string} [params.ogType="article"] — opengraph object type
 * @param {string} [params.publishedTime] — iso publication timestamp
 * @param {string} [params.authorName] — author display name
 * @returns {Object} next.js Metadata object
 */
export function buildContentSeoMetadata({
    isPublished,
    fallbackTitle = SEO_DEFAULTS.SITE_NAME,
    title,
    description,
    canonicalPath,
    shareImage = "",
    fallbackOgImage = "",
    ogType = "article",
    publishedTime,
    authorName,
}) {
    if (!isPublished) {
        return {
            title: fallbackTitle,
            robots: {
                index: false,
                follow: false,
            },
        }
    }

    const activeImage = shareImage || fallbackOgImage

    const metadata = {
        title,
        description,
        alternates: {
            canonical: canonicalPath,
        },
        openGraph: {
            title,
            description,
            siteName: SEO_DEFAULTS.SITE_NAME,
            type: ogType,
            url: canonicalPath,
            ...(publishedTime ? { publishedTime } : {}),
            ...(authorName ? { authors: [authorName] } : {}),
        },
        twitter: {
            card: SEO_DEFAULTS.TWITTER_CARD,
            title,
            description,
        },
    }

    if (activeImage) {
        metadata.openGraph.images = [{ url: activeImage }]
        metadata.twitter.images = [activeImage]
    }

    return metadata
}
