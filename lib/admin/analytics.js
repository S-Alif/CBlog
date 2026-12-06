/**
 * admin analytics, revenue, and user governance queries — lib/admin/analytics.js
 *
 * server-only aggregation layer for the operations overview console,
 * financial revenue & payout audits, and user/role directory management.
 */

import "server-only"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Report from "@/lib/db/models/report"
import Comment from "@/lib/db/models/comment"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import "@/lib/db/models/chapter"
import {
    BLOG_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import {
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
    getPrimaryRole,
    hasAnyRole,
} from "@/lib/constants/roles"
import {
    fromDbRoleCode,
    resolveUserRoles,
    toDbRoleCode,
} from "@/lib/auth/role-mapper"

const ACTIVE_SUBSCRIPTION_STATUSES = [
    "active",
    "trialing",
    "past_due",
]

const USERS_PAGE_SIZE = 20

/**
 * escapes regex metacharacters for safe case-insensitive mongodb search queries.
 *
 * @param {string} rawText — raw user search string
 * @returns {string} escaped regex pattern
 */
function escapeSearchPattern(rawText) {
    return rawText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * computes platform vs writer revenue split in cents for a completed purchase.
 * platform originals route 100% revenue to platform; writer stories keep 70/30 split.
 *
 * @param {number} amountPaidCents — gross payment in usd cents after discounts
 * @param {boolean} isPlatformStory — whether story is platform-owned
 * @returns {{ writerShareCents: number, platformShareCents: number }} split cents
 */
export function computePurchaseRevenueSplit(amountPaidCents, isPlatformStory) {
    const grossCents = Math.max(0, Number(amountPaidCents || 0))

    if (isPlatformStory) {
        return {
            writerShareCents: 0,
            platformShareCents: grossCents,
        }
    }

    const writerShareCents = Math.round(grossCents * PRICING_CONSTANTS.WRITER_REVENUE_SHARE)
    const platformShareCents = Math.max(0, grossCents - writerShareCents)

    return {
        writerShareCents,
        platformShareCents,
    }
}

/**
 * resolves yyyy-mm month string from a purchase document.
 *
 * @param {Object} purchase — purchase lean document
 * @returns {string} month identifier
 */
function resolveMonthKey(purchase) {
    if (typeof purchase?.purchaseMonth === "string" && purchase.purchaseMonth.trim()) {
        return purchase.purchaseMonth.trim()
    }

    if (purchase?.createdAt) {
        return new Date(purchase.createdAt).toISOString().slice(0, 7)
    }

    return "unknown"
}

/**
 * extracts decoded permanent and active temporary role metadata for admin display.
 *
 * @param {Object} userDoc — lean mongodb user record
 * @returns {Object} serialized governance user item without sensitive secrets or db codes
 */
function serializeGovernanceUser(userDoc) {
    const now = new Date()
    const permanentRoles = Array.isArray(userDoc.roles)
        ? userDoc.roles.map((code) => fromDbRoleCode(code)).filter(Boolean)
        : [ROLES.READER]

    const normalizedPermanentRoles = permanentRoles.length > 0
        ? Array.from(new Set(permanentRoles))
        : [ROLES.READER]

    const activeTemporaryRoles = Array.isArray(userDoc.temporaryRoles)
        ? userDoc.temporaryRoles
            .filter((grant) => grant?.code && grant?.expiresAt && new Date(grant.expiresAt) > now)
            .map((grant) => {
                const roleKey = fromDbRoleCode(grant.code)
                if (!roleKey) return null

                return {
                    role: roleKey,
                    label: ROLE_LABELS[roleKey] || roleKey,
                    expiresAt: grant.expiresAt.toISOString(),
                    reason: grant.reason || "",
                }
            })
            .filter(Boolean)
        : []

    const activeRoles = resolveUserRoles(userDoc)
    const primaryRole = getPrimaryRole(activeRoles)

    const recentWarnings = Array.isArray(userDoc.warningNotes)
        ? userDoc.warningNotes
            .slice(-3)
            .reverse()
            .map((entry) => ({
                reason: entry.reason,
                createdAt: entry.createdAt
                    ? entry.createdAt.toISOString()
                    : null,
            }))
        : []

    return {
        id: userDoc._id.toString(),
        name: userDoc.name,
        username: userDoc.username || "",
        email: userDoc.email,
        isEmailVerified: Boolean(userDoc.isEmailVerified),
        permanentRoles: normalizedPermanentRoles,
        activeTemporaryRoles,
        activeRoles,
        primaryRole,
        primaryRoleLabel: ROLE_LABELS[primaryRole] || primaryRole,
        primaryRoleBadgeClass: ROLE_BADGE_STYLES[primaryRole] || ROLE_BADGE_STYLES.reader,
        isStaff: hasAnyRole(activeRoles, STAFF_ROLES),
        warningsCount: Number(userDoc.warningsCount || 0),
        recentWarnings,
        isBanned: Boolean(userDoc.isBanned),
        banReason: userDoc.banReason || "",
        bannedAt: userDoc.bannedAt
            ? userDoc.bannedAt.toISOString()
            : null,
        createdAt: userDoc.createdAt
            ? userDoc.createdAt.toISOString()
            : null,
    }
}

/**
 * loads platform-wide operational overview metrics for the /admin dashboard.
 *
 * @returns {Promise<Object>} aggregated users, content, moderation, and finance summary
 */
export async function getAdminOverviewMetrics() {
    await connectToDatabase()

    const [
        users,
        blogAggregates,
        storyAggregates,
        openReportsCount,
        flaggedReportsCount,
        pendingBlogs,
        flaggedBlogs,
        flaggedStories,
        flaggedCommentsCount,
        fulfilledPurchases,
        refundedPurchasesCount,
        subscriptions,
        recentUsersRaw,
    ] = await Promise.all([
        User.find({})
            .select("roles temporaryRoles isEmailVerified isBanned warningsCount")
            .lean(),
        Blog.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    views: { $sum: "$viewsCount" },
                },
            },
        ]),
        Story.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    views: { $sum: "$viewsCount" },
                    chapters: { $sum: "$chaptersCount" },
                    featuredCount: {
                        $sum: {
                            $cond: ["$isFeatured", 1, 0],
                        },
                    },
                    platformCount: {
                        $sum: {
                            $cond: ["$isPlatformStory", 1, 0],
                        },
                    },
                },
            },
        ]),
        Report.countDocuments({
            status: { $in: ["pending", "flagged"] },
        }),
        Report.countDocuments({
            status: "flagged",
        }),
        Blog.find({ status: BLOG_STATUS.PENDING })
            .select("title slug readTimeMinutes author createdAt")
            .populate("author", "name username")
            .sort({ createdAt: 1 })
            .limit(5)
            .lean(),
        Blog.find({ isFlaggedForReview: true })
            .select("title slug reportCount author updatedAt")
            .populate("author", "name username")
            .sort({ reportCount: -1 })
            .limit(5)
            .lean(),
        Story.find({ isFlaggedForReview: true })
            .select("title slug reportCount author updatedAt")
            .populate("author", "name username")
            .sort({ reportCount: -1 })
            .limit(5)
            .lean(),
        Comment.countDocuments({
            status: "visible",
            flagCount: { $gt: 0 },
        }),
        Purchase.find({ status: "fulfilled" })
            .select("story purchaseType amountPaid couponCode")
            .populate("story", "isPlatformStory")
            .lean(),
        Purchase.countDocuments({ status: "refunded" }),
        Subscription.find({})
            .select("status")
            .lean(),
        User.find({})
            .select("name username email roles temporaryRoles isBanned warningsCount createdAt")
            .sort({ createdAt: -1 })
            .limit(6)
            .lean(),
    ])

    /* summarize user counts and role totals */
    const roleCounts = Object.fromEntries(
        Object.values(ROLES).map((roleKey) => [roleKey, 0])
    )
    let verifiedUsers = 0
    let bannedUsers = 0
    let warnedUsers = 0
    let staffAccounts = 0

    for (const account of users) {
        if (account.isEmailVerified) verifiedUsers += 1
        if (account.isBanned) bannedUsers += 1
        if (Number(account.warningsCount || 0) > 0) warnedUsers += 1

        const activeRoles = resolveUserRoles(account)
        if (hasAnyRole(activeRoles, STAFF_ROLES)) {
            staffAccounts += 1
        }

        for (const roleKey of activeRoles) {
            if (Object.hasOwn(roleCounts, roleKey)) {
                roleCounts[roleKey] += 1
            }
        }
    }

    /* summarize blog metrics */
    const blogCounts = {
        total: 0,
        published: 0,
        pending: 0,
        needsRevision: 0,
        rejected: 0,
        views: 0,
    }

    for (const row of blogAggregates) {
        const count = Number(row.count || 0)
        blogCounts.total += count
        blogCounts.views += Number(row.views || 0)

        if (row._id === BLOG_STATUS.PUBLISHED) blogCounts.published = count
        if (row._id === BLOG_STATUS.PENDING) blogCounts.pending = count
        if (row._id === BLOG_STATUS.NEEDS_REVISION) blogCounts.needsRevision = count
        if (row._id === BLOG_STATUS.REJECTED) blogCounts.rejected = count
    }

    /* summarize story metrics */
    const storyCounts = {
        total: 0,
        published: 0,
        draft: 0,
        views: 0,
        chapters: 0,
        featured: 0,
        platformOriginals: 0,
    }

    for (const row of storyAggregates) {
        const count = Number(row.count || 0)
        storyCounts.total += count
        storyCounts.views += Number(row.views || 0)
        storyCounts.chapters += Number(row.chapters || 0)
        storyCounts.featured += Number(row.featuredCount || 0)
        storyCounts.platformOriginals += Number(row.platformCount || 0)

        if (row._id === STORY_STATUS.PUBLISHED) storyCounts.published = count
        if (row._id === STORY_STATUS.DRAFT) storyCounts.draft = count
    }

    /* summarize revenue & subscription metrics */
    let grossPurchaseCents = 0
    let writerRoyaltiesCents = 0
    let platformPurchaseShareCents = 0
    let platformOriginalsRevenueCents = 0
    let bundleSalesCount = 0
    let chapterSalesCount = 0

    for (const purchase of fulfilledPurchases) {
        const isPlatform = Boolean(purchase.story?.isPlatformStory)
        const amountCents = Number(purchase.amountPaid || 0)
        const split = computePurchaseRevenueSplit(amountCents, isPlatform)

        grossPurchaseCents += amountCents
        writerRoyaltiesCents += split.writerShareCents
        platformPurchaseShareCents += split.platformShareCents

        if (isPlatform) {
            platformOriginalsRevenueCents += amountCents
        }

        if (purchase.purchaseType === "story") {
            bundleSalesCount += 1
        } else {
            chapterSalesCount += 1
        }
    }

    let activeSubscriptionsCount = 0
    let canceledSubscriptionsCount = 0

    for (const subscription of subscriptions) {
        if (ACTIVE_SUBSCRIPTION_STATUSES.includes(subscription.status)) {
            activeSubscriptionsCount += 1
        } else if (subscription.status === "canceled") {
            canceledSubscriptionsCount += 1
        }
    }

    const subscriptionPriceCents = Math.round(PRICING_CONSTANTS.SUBSCRIPTION_PRICE_USD * 100)
    const estimatedMrrCents = activeSubscriptionsCount * subscriptionPriceCents

    return {
        users: {
            total: users.length,
            verified: verifiedUsers,
            banned: bannedUsers,
            warned: warnedUsers,
            staff: staffAccounts,
            roleCounts,
            recentUsers: recentUsersRaw.map((item) => serializeGovernanceUser(item)),
        },
        content: {
            totalViews: blogCounts.views + storyCounts.views,
            blogs: blogCounts,
            stories: storyCounts,
        },
        moderation: {
            pendingBlogsCount: blogCounts.pending,
            needsRevisionCount: blogCounts.needsRevision,
            openReportsCount,
            flaggedReportsCount,
            flaggedCommentsCount,
            flaggedItemsCount: flaggedBlogs.length + flaggedStories.length,
            pendingBlogs: pendingBlogs.map((item) => ({
                id: item._id.toString(),
                title: item.title,
                slug: item.slug,
                readTimeMinutes: Number(item.readTimeMinutes || 1),
                authorName: item.author?.name || "Unknown",
                createdAt: item.createdAt ? item.createdAt.toISOString() : null,
            })),
            flaggedTargets: [
                ...flaggedBlogs.map((item) => ({
                    targetType: "blog",
                    targetId: item._id.toString(),
                    title: item.title,
                    reportCount: Number(item.reportCount || 0),
                    authorName: item.author?.name || "Unknown",
                })),
                ...flaggedStories.map((item) => ({
                    targetType: "story",
                    targetId: item._id.toString(),
                    title: item.title,
                    reportCount: Number(item.reportCount || 0),
                    authorName: item.author?.name || "Unknown",
                })),
            ]
                .sort((left, right) => right.reportCount - left.reportCount)
                .slice(0, 6),
        },
        finance: {
            fulfilledSalesCount: fulfilledPurchases.length,
            refundedSalesCount: refundedPurchasesCount,
            bundleSalesCount,
            chapterSalesCount,
            grossPurchaseCents,
            writerRoyaltiesCents,
            platformPurchaseShareCents,
            platformOriginalsRevenueCents,
            activeSubscriptionsCount,
            canceledSubscriptionsCount,
            estimatedMrrCents,
            totalPlatformRunRateCents: platformPurchaseShareCents + estimatedMrrCents,
        },
    }
}

/**
 * fetches paginated and filtered users directory for governance and support teams.
 *
 * @param {Object} [params] — directory search and pagination options
 * @param {string} [params.query=""] — search term matching name, username, or email
 * @param {string} [params.roleFilter="all"] — optional logical role key filter
 * @param {string} [params.statusFilter="all"] — status segment ("all"|"active"|"warned"|"banned"|"temp_staff")
 * @param {number} [params.page=1] — 1-based page index
 * @returns {Promise<Object>} directory rows, counts, and pagination metadata
 */
export async function getAdminUsersDirectory({
    query = "",
    roleFilter = "all",
    statusFilter = "all",
    page = 1,
} = {}) {
    await connectToDatabase()

    const currentPage = Math.max(1, Number(page) || 1)
    const mongoFilter = {}
    const trimmedQuery = query.trim()

    if (trimmedQuery) {
        const pattern = new RegExp(escapeSearchPattern(trimmedQuery), "i")
        mongoFilter.$or = [
            { name: pattern },
            { username: pattern },
            { email: pattern },
        ]
    }

    if (roleFilter && roleFilter !== "all" && Object.values(ROLES).includes(roleFilter)) {
        const dbCode = toDbRoleCode(roleFilter)
        mongoFilter.$and = mongoFilter.$and || []
        mongoFilter.$and.push({
            $or: [
                { roles: dbCode },
                {
                    temporaryRoles: {
                        $elemMatch: {
                            code: dbCode,
                            expiresAt: { $gt: new Date() },
                        },
                    },
                },
            ],
        })
    }

    if (statusFilter === "banned") {
        mongoFilter.isBanned = true
    } else if (statusFilter === "active") {
        mongoFilter.isBanned = false
    } else if (statusFilter === "warned") {
        mongoFilter.warningsCount = { $gt: 0 }
    } else if (statusFilter === "temp_staff") {
        mongoFilter.temporaryRoles = {
            $elemMatch: {
                expiresAt: { $gt: new Date() },
            },
        }
    }

    const [
        totalMatched,
        userDocs,
        totalUsers,
        bannedUsers,
        warnedUsers,
        tempRoleUsers,
    ] = await Promise.all([
        User.countDocuments(mongoFilter),
        User.find(mongoFilter)
            .select("name username email roles temporaryRoles isEmailVerified warningsCount warningNotes isBanned banReason bannedAt createdAt")
            .sort({ createdAt: -1 })
            .skip((currentPage - 1) * USERS_PAGE_SIZE)
            .limit(USERS_PAGE_SIZE)
            .lean(),
        User.countDocuments({}),
        User.countDocuments({ isBanned: true }),
        User.countDocuments({ warningsCount: { $gt: 0 } }),
        User.countDocuments({
            temporaryRoles: {
                $elemMatch: {
                    expiresAt: { $gt: new Date() },
                },
            },
        }),
    ])

    const totalPages = Math.max(1, Math.ceil(totalMatched / USERS_PAGE_SIZE))

    return {
        users: userDocs.map((doc) => serializeGovernanceUser(doc)),
        pagination: {
            currentPage,
            totalPages,
            totalMatched,
            pageSize: USERS_PAGE_SIZE,
        },
        summary: {
            totalUsers,
            activeUsers: Math.max(0, totalUsers - bannedUsers),
            bannedUsers,
            warnedUsers,
            tempRoleUsers,
        },
    }
}

/**
 * loads full platform revenue analytics, monthly ledgers, writer payouts,
 * subscription roster, and recent transactions for /admin/finance.
 *
 * @returns {Promise<Object>} complete financial overview dataset
 */
export async function getAdminFinanceMetrics() {
    await connectToDatabase()

    const [
        purchases,
        subscriptions,
    ] = await Promise.all([
        Purchase.find({
            status: { $in: ["fulfilled", "refunded"] },
        })
            .select("user story chapter purchaseType amountPaid couponCode discountApplied status purchaseMonth stripePaymentIntentId createdAt")
            .populate({
                path: "story",
                select: "title slug isPlatformStory author",
                populate: {
                    path: "author",
                    select: "name username email",
                },
            })
            .populate("chapter", "title chapterNumber")
            .populate("user", "name username email")
            .sort({ createdAt: -1 })
            .lean(),
        Subscription.find({})
            .select("user status slotsUsedThisPeriod currentPeriodEnd cancelAtPeriodEnd updatedAt")
            .populate("user", "name username email")
            .sort({ updatedAt: -1 })
            .limit(25)
            .lean(),
    ])

    const monthlyMap = new Map()
    const writerMap = new Map()

    let grossRevenueCents = 0
    let writerRoyaltiesCents = 0
    let platformNetCents = 0
    let platformOriginalsCents = 0
    let refundedRevenueCents = 0
    let fulfilledCount = 0
    let refundedCount = 0
    let bundleCount = 0
    let chapterCount = 0
    let couponOrdersCount = 0

    const recentTransactions = []

    for (const purchase of purchases) {
        const amountCents = Number(purchase.amountPaid || 0)
        const isPlatform = Boolean(purchase.story?.isPlatformStory)
        const split = computePurchaseRevenueSplit(amountCents, isPlatform)

        if (recentTransactions.length < 30) {
            recentTransactions.push({
                id: purchase._id.toString(),
                status: purchase.status,
                purchaseType: purchase.purchaseType,
                storyTitle: purchase.story?.title || "Unavailable Story",
                storySlug: purchase.story?.slug || "",
                isPlatformStory: isPlatform,
                chapterNumber: purchase.chapter?.chapterNumber ?? null,
                chapterTitle: purchase.chapter?.title || "",
                buyerName: purchase.user?.name || "Reader",
                buyerEmail: purchase.user?.email || "",
                couponCode: purchase.couponCode || "",
                discountPercent: Number(purchase.discountApplied || 0),
                amountPaidCents: amountCents,
                writerShareCents: split.writerShareCents,
                platformShareCents: split.platformShareCents,
                stripePaymentIntentId: purchase.stripePaymentIntentId || "",
                createdAt: purchase.createdAt
                    ? purchase.createdAt.toISOString()
                    : null,
            })
        }

        if (purchase.status === "refunded") {
            refundedCount += 1
            refundedRevenueCents += amountCents
            continue
        }

        fulfilledCount += 1
        grossRevenueCents += amountCents
        writerRoyaltiesCents += split.writerShareCents
        platformNetCents += split.platformShareCents

        if (isPlatform) {
            platformOriginalsCents += amountCents
        }
        if (purchase.purchaseType === "story") {
            bundleCount += 1
        } else {
            chapterCount += 1
        }
        if (purchase.couponCode) {
            couponOrdersCount += 1
        }

        /* accumulate monthly revenue breakdown */
        const monthKey = resolveMonthKey(purchase)
        const existingMonth = monthlyMap.get(monthKey) || {
            month: monthKey,
            salesCount: 0,
            bundleCount: 0,
            chapterCount: 0,
            grossCents: 0,
            writerCents: 0,
            platformCents: 0,
        }

        existingMonth.salesCount += 1
        existingMonth.grossCents += amountCents
        existingMonth.writerCents += split.writerShareCents
        existingMonth.platformCents += split.platformShareCents
        if (purchase.purchaseType === "story") {
            existingMonth.bundleCount += 1
        } else {
            existingMonth.chapterCount += 1
        }
        monthlyMap.set(monthKey, existingMonth)

        /* accumulate writer payouts ledger (non-platform works) */
        const storyAuthor = purchase.story?.author
        if (!isPlatform && storyAuthor?._id) {
            const authorId = storyAuthor._id.toString()
            const existingWriter = writerMap.get(authorId) || {
                authorId,
                name: storyAuthor.name || "Writer",
                username: storyAuthor.username || "",
                email: storyAuthor.email || "",
                salesCount: 0,
                grossCents: 0,
                writerShareCents: 0,
                platformShareCents: 0,
            }

            existingWriter.salesCount += 1
            existingWriter.grossCents += amountCents
            existingWriter.writerShareCents += split.writerShareCents
            existingWriter.platformShareCents += split.platformShareCents
            writerMap.set(authorId, existingWriter)
        }
    }

    let activeSubscriptionsCount = 0
    const normalizedSubscriptions = subscriptions.map((sub) => {
        if (ACTIVE_SUBSCRIPTION_STATUSES.includes(sub.status)) {
            activeSubscriptionsCount += 1
        }

        return {
            id: sub._id.toString(),
            subscriberName: sub.user?.name || "Reader",
            subscriberEmail: sub.user?.email || "",
            status: sub.status,
            slotsUsed: Number(sub.slotsUsedThisPeriod || 0),
            slotsLimit: PRICING_CONSTANTS.SUBSCRIPTION_MONTHLY_SLOTS,
            cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
            currentPeriodEnd: sub.currentPeriodEnd
                ? sub.currentPeriodEnd.toISOString()
                : null,
        }
    })

    const subscriptionPriceCents = Math.round(PRICING_CONSTANTS.SUBSCRIPTION_PRICE_USD * 100)
    const estimatedMrrCents = activeSubscriptionsCount * subscriptionPriceCents

    return {
        summary: {
            fulfilledCount,
            refundedCount,
            bundleCount,
            chapterCount,
            couponOrdersCount,
            grossRevenueCents,
            writerRoyaltiesCents,
            platformNetCents,
            platformOriginalsCents,
            refundedRevenueCents,
            activeSubscriptionsCount,
            estimatedMrrCents,
            totalPlatformEarningsCents: platformNetCents + estimatedMrrCents,
        },
        monthlyRevenue: Array.from(monthlyMap.values()).sort((left, right) =>
            right.month.localeCompare(left.month)
        ),
        writerPayouts: Array.from(writerMap.values()).sort(
            (left, right) => right.writerShareCents - left.writerShareCents
        ),
        recentTransactions,
        subscriptions: normalizedSubscriptions,
    }
}
