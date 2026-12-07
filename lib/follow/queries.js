/**
 * follow and personalized feed queries — lib/follow/queries.js
 *
 * server-only helpers loading follower counts, followed author lists,
 * discovery suggestions, and personalized published stories/blogs streams.
 */

import "server-only"
import mongoose from "mongoose"
import connectToDatabase from "@/lib/db/connect"
import Follow from "@/lib/db/models/follow"
import Story from "@/lib/db/models/story"
import Blog from "@/lib/db/models/blog"
import User from "@/lib/db/models/user"
import {
    BLOG_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import { ROLE_LABELS } from "@/lib/constants/roles"
import { serializeUserRoles } from "@/lib/auth/role-mapper"

const MAX_FOLLOWING_WRITERS_LIST = 60
const MAX_FEED_ITEMS_PER_TYPE = 24
const SUGGESTED_WRITERS_LIMIT = 6

/**
 * serializes a populated user record into a safe creator summary card.
 *
 * @param {Object} userDoc — lean mongodb user object
 * @returns {Object|null} serialized author profile summary or null when missing/banned
 */
function serializeAuthorCard(userDoc) {
    if (!userDoc || userDoc.isBanned) {
        return null
    }

    const { primaryRole } = serializeUserRoles(userDoc)
    const id = userDoc._id.toString()
    const profileHandle = userDoc.username || id

    return {
        id,
        name: userDoc.name,
        username: userDoc.username || "",
        bio: userDoc.bio || "",
        avatar: userDoc.avatar || "",
        profileHref: `/profile/${profileHandle}`,
        roleLabel: ROLE_LABELS[primaryRole] || primaryRole,
    }
}

/**
 * loads follower count, following count, and active follow status for a target profile.
 *
 * @param {Object} params — query inputs
 * @param {string} params.targetUserId — profile user id being viewed
 * @param {string|null} [params.viewerId=null] — signed-in visitor user id
 * @returns {Promise<{ followersCount: number, followingCount: number, isFollowing: boolean }>} follow metrics
 */
export async function getFollowSummary({
    targetUserId,
    viewerId = null,
}) {
    if (!targetUserId) {
        return {
            followersCount: 0,
            followingCount: 0,
            isFollowing: false,
        }
    }

    await connectToDatabase()

    const canCheckEdge = Boolean(viewerId && viewerId !== targetUserId)

    const [
        followersCount,
        followingCount,
        followEdge,
    ] = await Promise.all([
        Follow.countDocuments({ following: targetUserId }),
        Follow.countDocuments({ follower: targetUserId }),
        canCheckEdge
            ? Follow.exists({
                  follower: viewerId,
                  following: targetUserId,
              })
            : null,
    ])

    return {
        followersCount,
        followingCount,
        isFollowing: Boolean(followEdge),
    }
}

/**
 * suggests active authors who have published stories or blogs for empty following feeds.
 *
 * @param {Object} params — suggestion parameters
 * @param {string} params.excludeUserId — signed-in reader id to exclude
 * @param {Array<Object>} [params.excludedAuthorIds=[]] — already-followed author ids
 * @returns {Promise<Array<Object>>} suggested writer cards with publication counts
 */
async function getSuggestedWriters({
    excludeUserId,
    excludedAuthorIds = [],
}) {
    const [
        storyAuthors,
        blogAuthors,
    ] = await Promise.all([
        Story.aggregate([
            {
                $match: {
                    status: STORY_STATUS.PUBLISHED,
                },
            },
            {
                $group: {
                    _id: "$author",
                    publishedStories: { $sum: 1 },
                    totalViews: { $sum: "$viewsCount" },
                },
            },
        ]),
        Blog.aggregate([
            {
                $match: {
                    status: BLOG_STATUS.PUBLISHED,
                },
            },
            {
                $group: {
                    _id: "$author",
                    publishedBlogs: { $sum: 1 },
                    totalViews: { $sum: "$viewsCount" },
                },
            },
        ]),
    ])

    const statsByAuthor = new Map()
    const excludedSet = new Set([
        excludeUserId,
        ...excludedAuthorIds.map((item) => item.toString()),
    ])

    for (const row of storyAuthors) {
        if (!row._id) continue
        const key = row._id.toString()
        if (excludedSet.has(key)) continue

        statsByAuthor.set(key, {
            id: key,
            publishedCount: Number(row.publishedStories || 0),
            totalViews: Number(row.totalViews || 0),
        })
    }

    for (const row of blogAuthors) {
        if (!row._id) continue
        const key = row._id.toString()
        if (excludedSet.has(key)) continue

        const existing = statsByAuthor.get(key) || {
            id: key,
            publishedCount: 0,
            totalViews: 0,
        }
        existing.publishedCount += Number(row.publishedBlogs || 0)
        existing.totalViews += Number(row.totalViews || 0)
        statsByAuthor.set(key, existing)
    }

    const candidateIds = Array.from(statsByAuthor.values())
        .sort((left, right) => right.totalViews - left.totalViews)
        .slice(0, SUGGESTED_WRITERS_LIMIT)
        .map((item) => item.id)

    if (candidateIds.length === 0) {
        return []
    }

    const candidateObjectIds = candidateIds.map((id) => new mongoose.Types.ObjectId(id))

    const [
        userDocs,
        followerCountsAgg,
    ] = await Promise.all([
        User.find({
            _id: { $in: candidateIds },
            isBanned: false,
        })
            .select("name username bio avatar roles temporaryRoles isBanned")
            .lean(),
        Follow.aggregate([
            {
                $match: {
                    following: { $in: candidateObjectIds },
                },
            },
            {
                $group: {
                    _id: "$following",
                    followersCount: { $sum: 1 },
                },
            },
        ]),
    ])

    const followersMap = new Map()
    for (const row of followerCountsAgg) {
        if (row._id) {
            followersMap.set(row._id.toString(), Number(row.followersCount || 0))
        }
    }

    const suggestions = []
    for (const userDoc of userDocs) {
        const card = serializeAuthorCard(userDoc)
        if (!card) continue

        const stats = statsByAuthor.get(card.id)
        suggestions.push({
            ...card,
            publishedCount: stats?.publishedCount || 0,
            followersCount: followersMap.get(card.id) || 0,
        })
    }

    return suggestions.sort((left, right) => right.publishedCount - left.publishedCount)
}

/**
 * loads a member's personalized feed of followed writers and their published releases.
 *
 * @param {Object} params — feed query parameters
 * @param {string} params.userId — signed-in member id
 * @param {"all"|"stories"|"blogs"} [params.typeFilter="all"] — optional release type filter
 * @param {"latest"|"popular"} [params.sort="latest"] — sort preference
 * @returns {Promise<Object>} followed writers, stories, blogs, unified feed, and suggestions
 */
export async function getPersonalizedFollowingFeed({
    userId,
    typeFilter = "all",
    sort = "latest",
}) {
    await connectToDatabase()

    const followEdges = await Follow.find({ follower: userId })
        .populate("following", "name username bio avatar roles temporaryRoles isBanned")
        .sort({ createdAt: -1 })
        .limit(MAX_FOLLOWING_WRITERS_LIST)
        .lean()

    const followedWriters = []
    const activeAuthorObjectIds = []

    for (const edge of followEdges) {
        const writerCard = serializeAuthorCard(edge.following)
        if (!writerCard) continue

        followedWriters.push({
            ...writerCard,
            followedAt: edge.createdAt ? edge.createdAt.toISOString() : null,
        })
        activeAuthorObjectIds.push(edge.following._id)
    }

    if (activeAuthorObjectIds.length === 0) {
        const suggestedWriters = await getSuggestedWriters({
            excludeUserId: userId,
        })

        return {
            followedWriters: [],
            stories: [],
            blogs: [],
            feedItems: [],
            suggestedWriters,
        }
    }

    const shouldLoadStories = typeFilter === "all" || typeFilter === "stories"
    const shouldLoadBlogs = typeFilter === "all" || typeFilter === "blogs"

    const storySort = sort === "popular"
        ? { viewsCount: -1, updatedAt: -1 }
        : { publishedAt: -1, updatedAt: -1 }

    const blogSort = sort === "popular"
        ? { viewsCount: -1, publishedAt: -1 }
        : { publishedAt: -1, createdAt: -1 }

    const [
        stories,
        blogs,
        suggestedWriters,
        followedCountsAgg,
    ] = await Promise.all([
        shouldLoadStories
            ? Story.find({
                  author: { $in: activeAuthorObjectIds },
                  status: STORY_STATUS.PUBLISHED,
              })
                  .populate("author", "name username avatar")
                  .sort(storySort)
                  .limit(MAX_FEED_ITEMS_PER_TYPE)
                  .lean()
            : Promise.resolve([]),
        shouldLoadBlogs
            ? Blog.find({
                  author: { $in: activeAuthorObjectIds },
                  status: BLOG_STATUS.PUBLISHED,
              })
                  .select("-content")
                  .populate("author", "name username avatar")
                  .sort(blogSort)
                  .limit(MAX_FEED_ITEMS_PER_TYPE)
                  .lean()
            : Promise.resolve([]),
        getSuggestedWriters({
            excludeUserId: userId,
            excludedAuthorIds: activeAuthorObjectIds,
        }),
        Follow.aggregate([
            {
                $match: {
                    following: { $in: activeAuthorObjectIds },
                },
            },
            {
                $group: {
                    _id: "$following",
                    followersCount: { $sum: 1 },
                },
            },
        ]),
    ])

    const followedCountMap = new Map()
    for (const row of followedCountsAgg) {
        if (row._id) {
            followedCountMap.set(row._id.toString(), Number(row.followersCount || 0))
        }
    }

    const enrichedFollowedWriters = followedWriters.map((writer) => ({
        ...writer,
        followersCount: followedCountMap.get(writer.id) || 1,
    }))

    const feedItems = [
        ...stories.map((story) => ({
            feedType: "story",
            id: `story-${story._id.toString()}`,
            sortDate: new Date(story.publishedAt || story.updatedAt || story.createdAt || 0).getTime(),
            viewsCount: Number(story.viewsCount || 0),
            item: story,
        })),
        ...blogs.map((blog) => ({
            feedType: "blog",
            id: `blog-${blog._id.toString()}`,
            sortDate: new Date(blog.publishedAt || blog.createdAt || 0).getTime(),
            viewsCount: Number(blog.viewsCount || 0),
            item: blog,
        })),
    ].sort((left, right) => {
        if (sort === "popular") {
            return right.viewsCount - left.viewsCount
        }
        return right.sortDate - left.sortDate
    })

    return {
        followedWriters: enrichedFollowedWriters,
        stories,
        blogs,
        feedItems,
        suggestedWriters,
    }
}
