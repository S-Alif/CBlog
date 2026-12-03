/**
 * public discovery & search queries — lib/discovery/queries.js
 *
 * server-only mongodb queries for homepage spotlights, genre/tag taxonomies,
 * full-text search filters, sorting, and pagination across published blogs and stories.
 */

import "server-only"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import "@/lib/db/models/user"
import {
    BLOG_STATUS,
    DISCOVERY_CONSTANTS,
    STORY_STATUS,
} from "@/lib/constants/content"

/**
 * escapes special regex characters in user-supplied search terms.
 *
 * @param {string} rawText — raw search text
 * @returns {string} regex-safe literal pattern
 */
function escapeSearchRegex(rawText) {
    return String(rawText || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * builds a case-insensitive regex $or clause across target string/array fields.
 *
 * @param {string} rawQuery — trimmed search string
 * @param {string[]} fields — schema paths to search
 * @returns {Object|null} mongodb filter fragment or null
 */
function buildSearchFilter(rawQuery, fields) {
    const cleanQuery = String(rawQuery || "").trim()
    if (!cleanQuery) return null

    const pattern = new RegExp(escapeSearchRegex(cleanQuery), "i")
    return {
        $or: fields.map((field) => ({
            [field]: pattern,
        })),
    }
}

/**
 * normalizes requested page index to a positive integer >= 1.
 *
 * @param {string|number|undefined} rawPage — url query param page
 * @returns {number} normalized 1-based page number
 */
function normalizePageNumber(rawPage) {
    const parsed = Number.parseInt(String(rawPage || "1"), 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

/**
 * aggregates unique genre or tag counts across published documents.
 *
 * @param {Object} params — aggregation options
 * @param {Object} params.model — mongoose model (Story or Blog)
 * @param {string} params.publishedStatus — published status constant
 * @param {string} params.fieldName — array field path ("genres" or "tags")
 * @param {number} [params.limit] — maximum unique items returned
 * @returns {Promise<Array<{ name: string, count: number }>>} sorted taxonomy list
 */
async function aggregateTaxonomy({
    model,
    publishedStatus,
    fieldName,
    limit = DISCOVERY_CONSTANTS.TAXONOMY_LIMIT,
}) {
    const results = await model.aggregate([
        {
            $match: {
                status: publishedStatus,
            },
        },
        {
            $unwind: `$${fieldName}`,
        },
        {
            $project: {
                cleanValue: {
                    $trim: {
                        input: `$${fieldName}`,
                    },
                },
            },
        },
        {
            $match: {
                cleanValue: { $ne: "" },
            },
        },
        {
            $group: {
                _id: { $toLower: "$cleanValue" },
                name: { $first: "$cleanValue" },
                count: { $sum: 1 },
            },
        },
        {
            $sort: {
                count: -1,
                name: 1,
            },
        },
        {
            $limit: limit,
        },
    ])

    return results.map((item) => ({
        name: item.name,
        count: item.count,
    }))
}

/**
 * shared paginated query runner across Story and Blog discovery collections.
 *
 * @param {Object} params — pagination query parameters
 * @returns {Promise<{ items: Array<Object>, totalCount: number, totalPages: number, currentPage: number }>} paginated page result
 */
async function runPaginatedQuery({
    model,
    query,
    sortSpec,
    page,
    limit = DISCOVERY_CONSTANTS.BROWSE_PAGE_SIZE,
    selectFields = "",
}) {
    const currentPage = normalizePageNumber(page)
    const totalCount = await model.countDocuments(query)
    const totalPages = Math.max(1, Math.ceil(totalCount / limit))
    const safePage = Math.min(currentPage, totalPages)
    const skipCount = (safePage - 1) * limit

    let finder = model
        .find(query)
        .populate("author", "name username avatar")
        .sort(sortSpec)
        .skip(skipCount)
        .limit(limit)

    if (selectFields) {
        finder = finder.select(selectFields)
    }

    const items = await finder.lean()

    return {
        items,
        totalCount,
        totalPages,
        currentPage: safePage,
    }
}

/**
 * loads curated spotlights, popular stories, latest blogs, and top taxonomy lists for /.
 *
 * @returns {Promise<Object>} homepage discovery datasets
 */
export async function getHomepageDiscoveryData() {
    await connectToDatabase()

    const [
        platformOriginals,
        featuredPicks,
        popularStories,
        latestBlogs,
        topGenres,
        topTags,
    ] = await Promise.all([
        Story.find({
            status: STORY_STATUS.PUBLISHED,
            isPlatformStory: true,
        })
            .populate("author", "name username avatar")
            .sort({
                isFeatured: -1,
                viewsCount: -1,
                createdAt: -1,
            })
            .limit(DISCOVERY_CONSTANTS.HOME_SPOTLIGHT_LIMIT)
            .lean(),
        Story.find({
            status: STORY_STATUS.PUBLISHED,
            isFeatured: true,
            isPlatformStory: false,
        })
            .populate("author", "name username avatar")
            .sort({
                viewsCount: -1,
                createdAt: -1,
            })
            .limit(DISCOVERY_CONSTANTS.HOME_SPOTLIGHT_LIMIT)
            .lean(),
        Story.find({
            status: STORY_STATUS.PUBLISHED,
        })
            .populate("author", "name username avatar")
            .sort({
                viewsCount: -1,
                createdAt: -1,
            })
            .limit(DISCOVERY_CONSTANTS.HOME_FEED_LIMIT)
            .lean(),
        Blog.find({
            status: BLOG_STATUS.PUBLISHED,
        })
            .select("-content")
            .populate("author", "name username avatar")
            .sort({
                publishedAt: -1,
                createdAt: -1,
            })
            .limit(DISCOVERY_CONSTANTS.HOME_FEED_LIMIT)
            .lean(),
        aggregateTaxonomy({
            model: Story,
            publishedStatus: STORY_STATUS.PUBLISHED,
            fieldName: "genres",
        }),
        aggregateTaxonomy({
            model: Blog,
            publishedStatus: BLOG_STATUS.PUBLISHED,
            fieldName: "tags",
        }),
    ])

    return {
        platformOriginals,
        featuredPicks,
        popularStories,
        latestBlogs,
        topGenres,
        topTags,
    }
}

/**
 * searches and filters published serialized stories for /stories.
 *
 * @param {Object} params — url search params
 * @param {string} [params.q] — search keywords
 * @param {string} [params.genre] — selected genre filter
 * @param {string} [params.filter] — segment filter ("all" | "featured" | "originals" | "free-preview")
 * @param {string} [params.sort] — sort order ("latest" | "popular")
 * @param {string|number} [params.page] — page number
 * @returns {Promise<Object>} filtered stories, pagination metadata, and genres
 */
export async function browseStories({
    q = "",
    genre = "",
    filter = "all",
    sort = "latest",
    page = 1,
}) {
    await connectToDatabase()

    const query = {
        status: STORY_STATUS.PUBLISHED,
    }

    const searchClause = buildSearchFilter(q, [
        "title",
        "synopsis",
        "genres",
    ])
    if (searchClause) {
        Object.assign(query, searchClause)
    }

    const cleanGenre = String(genre || "").trim()
    if (cleanGenre) {
        query.genres = new RegExp(`^${escapeSearchRegex(cleanGenre)}$`, "i")
    }

    if (filter === "originals") {
        query.isPlatformStory = true
    } else if (filter === "featured") {
        query.isFeatured = true
    } else if (filter === "free-preview") {
        query.isFreePreview = true
    }

    const sortSpec = sort === "popular"
        ? {
            viewsCount: -1,
            createdAt: -1,
        }
        : {
            isFeatured: -1,
            createdAt: -1,
        }

    const [paginated, genres] = await Promise.all([
        runPaginatedQuery({
            model: Story,
            query,
            sortSpec,
            page,
        }),
        aggregateTaxonomy({
            model: Story,
            publishedStatus: STORY_STATUS.PUBLISHED,
            fieldName: "genres",
        }),
    ])

    return {
        stories: paginated.items,
        totalCount: paginated.totalCount,
        totalPages: paginated.totalPages,
        currentPage: paginated.currentPage,
        genres,
    }
}

/**
 * searches and filters published free blog articles for /blogs.
 *
 * @param {Object} params — url search params
 * @param {string} [params.q] — search keywords
 * @param {string} [params.tag] — selected tag filter
 * @param {string} [params.sort] — sort order ("latest" | "popular")
 * @param {string|number} [params.page] — page number
 * @returns {Promise<Object>} filtered blogs, pagination metadata, and tags
 */
export async function browseBlogs({
    q = "",
    tag = "",
    sort = "latest",
    page = 1,
}) {
    await connectToDatabase()

    const query = {
        status: BLOG_STATUS.PUBLISHED,
    }

    const searchClause = buildSearchFilter(q, [
        "title",
        "excerpt",
        "tags",
    ])
    if (searchClause) {
        Object.assign(query, searchClause)
    }

    const cleanTag = String(tag || "").trim()
    if (cleanTag) {
        query.tags = new RegExp(`^${escapeSearchRegex(cleanTag)}$`, "i")
    }

    const sortSpec = sort === "popular"
        ? {
            viewsCount: -1,
            publishedAt: -1,
            createdAt: -1,
        }
        : {
            publishedAt: -1,
            createdAt: -1,
        }

    const [paginated, tags] = await Promise.all([
        runPaginatedQuery({
            model: Blog,
            query,
            sortSpec,
            page,
            selectFields: "-content",
        }),
        aggregateTaxonomy({
            model: Blog,
            publishedStatus: BLOG_STATUS.PUBLISHED,
            fieldName: "tags",
        }),
    ])

    return {
        blogs: paginated.items,
        totalCount: paginated.totalCount,
        totalPages: paginated.totalPages,
        currentPage: paginated.currentPage,
        tags,
    }
}
