/**
 * dynamic xml sitemap generator — app/sitemap.js
 *
 * builds the platform sitemap containing indexable static pages,
 * all published blogs, and all published serialized stories.
 */

import { cacheLife, cacheTag } from "next/cache"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import { getCachedPageMetaMap } from "@/lib/seo/metadata"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { BLOG_STATUS, STORY_STATUS } from "@/lib/constants/content"
import { PLATFORM_SEO_PAGES, SEO_CACHE_TAGS } from "@/lib/constants/seo"
import { ROUTES } from "@/lib/constants/routes"

/**
 * collects and caches indexable urls for sitemap rendering.
 *
 * @returns {Promise<Array<Object>>} sitemap entry array
 */
async function getCachedSitemapEntries() {
    "use cache"
    cacheTag(SEO_CACHE_TAGS.SITEMAP, SEO_CACHE_TAGS.PAGE_SEO)
    cacheLife("hours")

    const baseUrl = PUBLIC_ENV.APP_URL.replace(/\/$/, "")
    const pageMetaMap = await getCachedPageMetaMap()
    const entries = []

    for (const pageDef of PLATFORM_SEO_PAGES) {
        const override = pageMetaMap[pageDef.routePath]
        const isNoIndex = override ? Boolean(override.noIndex) : Boolean(pageDef.defaultNoIndex)

        if (isNoIndex) continue

        entries.push({
            url: `${baseUrl}${pageDef.routePath === ROUTES.HOME ? "" : pageDef.routePath}`,
            lastModified: override?.updatedAt || new Date().toISOString(),
            changeFrequency: pageDef.routePath === ROUTES.HOME ? "daily" : "weekly",
            priority: pageDef.routePath === ROUTES.HOME ? 1 : 0.7,
        })
    }

    try {
        await connectToDatabase()

        const [blogs, stories] = await Promise.all([
            Blog.find({ status: BLOG_STATUS.PUBLISHED })
                .select("slug updatedAt")
                .sort({ updatedAt: -1 })
                .lean(),
            Story.find({ status: STORY_STATUS.PUBLISHED })
                .select("slug updatedAt")
                .sort({ updatedAt: -1 })
                .lean(),
        ])

        for (const blog of blogs) {
            entries.push({
                url: `${baseUrl}/blog/${blog.slug}`,
                lastModified: blog.updatedAt ? blog.updatedAt.toISOString() : new Date().toISOString(),
                changeFrequency: "weekly",
                priority: 0.8,
            })
        }

        for (const story of stories) {
            entries.push({
                url: `${baseUrl}/story/${story.slug}`,
                lastModified: story.updatedAt ? story.updatedAt.toISOString() : new Date().toISOString(),
                changeFrequency: "weekly",
                priority: 0.9,
            })
        }
    } catch {
        /* preserve static platform routes if db is unavailable during build */
    }

    return entries
}

/**
 * generates /sitemap.xml entries for crawlers.
 *
 * @returns {Promise<Array<Object>>} sitemap entries
 */
export default async function sitemap() {
    return getCachedSitemapEntries()
}
