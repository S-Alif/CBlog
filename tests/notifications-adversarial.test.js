/**
 * adversarial notification regression suite — tests/notifications-adversarial.test.js
 *
 * exercises boundary conditions, malformed inputs, cross-recipient isolation,
 * concurrent dedupekey races, >1000-recipient chunking, opaque role resolution,
 * story/chapter/report state guards, and ui/shell structural invariants.
 */

import "../scripts/seed-loader.js"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
    after,
    before,
    describe,
    it,
} from "node:test"
import mongoose from "mongoose"

const connectToDatabase = (await import("@/lib/db/connect")).default
const User = (await import("@/lib/db/models/user")).default
const Follow = (await import("@/lib/db/models/follow")).default
const Story = (await import("@/lib/db/models/story")).default
const Chapter = (await import("@/lib/db/models/chapter")).default
const Blog = (await import("@/lib/db/models/blog")).default
const Notification = (await import("@/lib/db/models/notification")).default
const { toDbRoleCode } = await import("@/lib/auth/role-mapper")
const {
    CHAPTER_STATUS,
    STORY_STATUS,
} = await import("@/lib/constants/content")
const {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_QUERY_DEFAULTS,
    NOTIFICATION_TARGET_TYPES,
    NOTIFICATION_TYPES,
} = await import("@/lib/constants/notifications")
const { ROLES } = await import("@/lib/constants/roles")
const {
    PROTECTED_ROUTES,
    ROUTES,
} = await import("@/lib/constants/routes")
const {
    listNotificationsQuerySchema,
    markNotificationReadSchema,
} = await import("@/lib/notification/validation")
const {
    createNotificationsForRecipients,
    getUnreadNotificationCount,
    listUserNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
    notifyAuthorOfBlogModeration,
    notifyFollowersOfPublishedChapter,
    notifyReportEscalated,
    notifyReportResolved,
    resolveReportStaffRecipientIds,
} = await import("@/lib/notification/service")

const RUN_PREFIX = `adv_notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
const WORKSPACE_ROOT = process.cwd()
let userSequenceCounter = 0

const trackedCleanupIds = {
    userIds: [],
    followIds: [],
    storyIds: [],
    chapterIds: [],
    blogIds: [],
    notificationIds: [],
    dedupePrefixes: [RUN_PREFIX],
}

/**
 * creates an isolated test user document and registers it for cleanup.
 *
 * @param {Object} params — user configuration overrides
 * @param {string} params.label — short identifier suffix
 * @param {string[]} [params.roleCodes] — opaque database role codes
 * @param {Array<Object>} [params.temporaryRoles=[]] — temporary role grant entries
 * @param {boolean} [params.isBanned=false] — whether account is suspended
 * @returns {Promise<Object>} created mongoose user document
 */
async function createTrackedUser({
    label,
    roleCodes = [toDbRoleCode(ROLES.READER)],
    temporaryRoles = [],
    isBanned = false,
}) {
    userSequenceCounter += 1
    const shortTag = `${Date.now().toString(36)}_${userSequenceCounter}`
    const uniqueEmail = `${RUN_PREFIX}_${label}_${userSequenceCounter}@example.test`
    const createdUser = await User.create({
        name: `Test ${label}`,
        username: `adv_${shortTag}`.toLowerCase(),
        email: uniqueEmail,
        password: "test-password-hash-placeholder",
        roles: roleCodes,
        temporaryRoles,
        isBanned,
    })

    trackedCleanupIds.userIds.push(createdUser._id)
    return createdUser
}

/**
 * reads a workspace file relative to the project root as utf-8 text.
 *
 * @param {string} relativePath — path inside repository
 * @returns {string} file contents
 */
function readWorkspaceFile(relativePath) {
    return fs.readFileSync(path.join(WORKSPACE_ROOT, relativePath), "utf8")
}

/**
 * recursively lists all source files under a directory relative to workspace root.
 *
 * @param {string} relativeDir — relative directory path
 * @returns {string[]} list of relative file paths
 */
function collectSourceFiles(relativeDir) {
    const startPath = path.join(WORKSPACE_ROOT, relativeDir)
    if (!fs.existsSync(startPath)) {
        return []
    }

    const collected = []
    const entries = fs.readdirSync(startPath, { withFileTypes: true })

    for (const entry of entries) {
        const nextRelative = path.join(relativeDir, entry.name)
        if (entry.isDirectory()) {
            collected.push(...collectSourceFiles(nextRelative))
        } else if (entry.name.endsWith(".js") || entry.name.endsWith(".jsx")) {
            collected.push(nextRelative)
        }
    }

    return collected
}

describe("notifications adversarial boundaries and regressions", () => {
    before(async () => {
        await connectToDatabase()
        await Notification.syncIndexes()
    })

    after(async () => {
        try {
            await connectToDatabase()

            if (trackedCleanupIds.notificationIds.length > 0) {
                await Notification.deleteMany({
                    _id: { $in: trackedCleanupIds.notificationIds },
                })
            }

            if (trackedCleanupIds.dedupePrefixes.length > 0) {
                const escapedPrefix = trackedCleanupIds.dedupePrefixes[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
                await Notification.deleteMany({
                    dedupeKey: { $regex: `^${escapedPrefix}` },
                })
            }

            if (trackedCleanupIds.userIds.length > 0) {
                await Notification.deleteMany({
                    recipient: { $in: trackedCleanupIds.userIds },
                })
            }

            if (trackedCleanupIds.followIds.length > 0) {
                await Follow.deleteMany({
                    _id: { $in: trackedCleanupIds.followIds },
                })
            }

            if (trackedCleanupIds.chapterIds.length > 0) {
                await Chapter.deleteMany({
                    _id: { $in: trackedCleanupIds.chapterIds },
                })
            }

            if (trackedCleanupIds.storyIds.length > 0) {
                await Story.deleteMany({
                    _id: { $in: trackedCleanupIds.storyIds },
                })
            }

            if (trackedCleanupIds.blogIds.length > 0) {
                await Blog.deleteMany({
                    _id: { $in: trackedCleanupIds.blogIds },
                })
            }

            if (trackedCleanupIds.userIds.length > 0) {
                await User.deleteMany({
                    _id: { $in: trackedCleanupIds.userIds },
                })
            }
        } finally {
            await mongoose.disconnect()
        }
    })

    describe("validation schemas and malformed query parameters", () => {
        it("rejects out-of-range page, limit, filter, and category query values", () => {
            const invalidInputs = [
                { page: 0 },
                { page: -3 },
                { page: 1.5 },
                { page: "bogus" },
                { limit: 0 },
                { limit: 51 },
                { limit: 999 },
                { limit: "nan" },
                { filter: "bogus" },
                { filter: "read" },
                { category: "bogus" },
                { category: "admin" },
            ]

            for (const candidateQuery of invalidInputs) {
                const result = listNotificationsQuerySchema.safeParse(candidateQuery)
                assert.equal(
                    result.success,
                    false,
                    `expected validation rejection for ${JSON.stringify(candidateQuery)}`
                )
            }
        })

        it("accepts boundary query defaults and maximum limit", () => {
            const defaultResult = listNotificationsQuerySchema.safeParse({})
            assert.equal(defaultResult.success, true)
            assert.deepEqual(defaultResult.data, {
                filter: "all",
                category: "all",
                page: 1,
                limit: 20,
            })

            const maxResult = listNotificationsQuerySchema.safeParse({
                filter: "unread",
                category: NOTIFICATION_CATEGORIES.REPORT,
                page: "2",
                limit: String(NOTIFICATION_QUERY_DEFAULTS.MAX_LIMIT),
            })
            assert.equal(maxResult.success, true)
            assert.deepEqual(maxResult.data, {
                filter: "unread",
                category: "report",
                page: 2,
                limit: 50,
            })
        })

        it("rejects empty and malformed notification identifiers", () => {
            for (const badId of [
                "",
                "   ",
                "not-an-objectid",
                "12345",
                "zzzzzzzzzzzzzzzzzzzzzzzz",
            ]) {
                const parsed = markNotificationReadSchema.safeParse({ notificationId: badId })
                assert.equal(parsed.success, false, `expected invalid objectid rejection for "${badId}"`)
            }
        })
    })

    describe("service guards, truncation, concurrency races, and batch chunking", () => {
        it("guards empty recipient arrays, open-redirect links, and missing required text", async () => {
            const emptyResult = await createNotificationsForRecipients({
                recipients: [
                    "",
                    null,
                    undefined,
                    "bad-id",
                ],
                type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
                category: NOTIFICATION_CATEGORIES.STORY,
                title: "Ignored",
                message: "No valid recipients",
                link: "/stories",
                targetType: NOTIFICATION_TARGET_TYPES.STORY,
                targetId: new mongoose.Types.ObjectId(),
            })
            assert.equal(emptyResult.insertedCount, 0)

            const syntheticRecipient = new mongoose.Types.ObjectId().toString()
            const syntheticTarget = new mongoose.Types.ObjectId().toString()

            for (const unsafeLink of [
                "https://evil.example/phish",
                "//evil.example/redirect",
                "javascript:alert(1)",
                "relative-without-slash",
                "",
            ]) {
                await assert.rejects(
                    () => createNotificationsForRecipients({
                        recipients: [syntheticRecipient],
                        type: NOTIFICATION_TYPES.BLOG_APPROVED,
                        category: NOTIFICATION_CATEGORIES.MODERATION,
                        title: "Unsafe link check",
                        message: "Should reject non-relative paths",
                        link: unsafeLink,
                        targetType: NOTIFICATION_TARGET_TYPES.BLOG,
                        targetId: syntheticTarget,
                    }),
                    /relative in-app path/i
                )
            }

            await assert.rejects(
                () => createNotificationsForRecipients({
                    recipients: [syntheticRecipient],
                    type: NOTIFICATION_TYPES.BLOG_APPROVED,
                    category: NOTIFICATION_CATEGORIES.MODERATION,
                    title: "   ",
                    message: "Valid message",
                    link: "/blogs",
                    targetType: NOTIFICATION_TARGET_TYPES.BLOG,
                    targetId: syntheticTarget,
                }),
                /title and message are required/i
            )
        })

        it("truncates oversized title, message, and note metadata safely within schema limits", async () => {
            const recipientUser = await createTrackedUser({ label: "trunc" })
            const targetId = new mongoose.Types.ObjectId()
            const dedupeKey = `${RUN_PREFIX}:truncate:${Date.now()}`

            const result = await createNotificationsForRecipients({
                recipients: [recipientUser._id],
                type: NOTIFICATION_TYPES.BLOG_REJECTED,
                category: NOTIFICATION_CATEGORIES.MODERATION,
                title: "T".repeat(260),
                message: "M".repeat(720),
                link: "/write/123",
                targetType: NOTIFICATION_TARGET_TYPES.BLOG,
                targetId,
                metadata: {
                    note: "N".repeat(360),
                    outcome: "rejected",
                },
                buildDedupeKey: () => dedupeKey,
            })

            assert.equal(result.insertedCount, 1)

            const savedDoc = await Notification.findOne({ dedupeKey }).lean()
            assert.ok(savedDoc)
            assert.ok(savedDoc.title.length <= 200)
            assert.ok(savedDoc.title.endsWith("..."))
            assert.ok(savedDoc.message.length <= 600)
            assert.ok(savedDoc.message.endsWith("..."))
            assert.ok(savedDoc.metadata.note.length <= NOTIFICATION_QUERY_DEFAULTS.MAX_NOTE_PREVIEW_LENGTH)
            assert.ok(savedDoc.metadata.note.endsWith("..."))
        })

        it("handles concurrent duplicate dedupeKey writes idempotently without surfacing E11000", async () => {
            const recipientUser = await createTrackedUser({ label: "race" })
            const sharedTargetId = new mongoose.Types.ObjectId()
            const sharedDedupeKey = `${RUN_PREFIX}:concurrent_race:${recipientUser._id.toString()}`

            const concurrentAttempts = Array.from({ length: 8 }, () =>
                createNotificationsForRecipients({
                    recipients: [
                        recipientUser._id,
                        recipientUser._id.toString(),
                    ],
                    type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
                    category: NOTIFICATION_CATEGORIES.STORY,
                    title: "Concurrent alert",
                    message: "Only one document should survive concurrent upserts",
                    link: "/story/race-test/chapter/1",
                    targetType: NOTIFICATION_TARGET_TYPES.CHAPTER,
                    targetId: sharedTargetId,
                    buildDedupeKey: () => sharedDedupeKey,
                })
            )

            const settledResults = await Promise.all(concurrentAttempts)
            const totalInserted = settledResults.reduce(
                (runningTotal, entry) => runningTotal + Number(entry.insertedCount || 0),
                0
            )
            const persistedCount = await Notification.countDocuments({ dedupeKey: sharedDedupeKey })

            assert.equal(persistedCount, 1)
            assert.equal(totalInserted, 1)
        })

        it("chunks >1000 recipients across multiple batches and cleans up every record", async () => {
            const syntheticRecipientIds = Array.from(
                { length: 1005 },
                () => new mongoose.Types.ObjectId().toString()
            )
            const targetId = new mongoose.Types.ObjectId()
            const batchTag = `${RUN_PREFIX}:batch1005`

            try {
                const firstPass = await createNotificationsForRecipients({
                    recipients: syntheticRecipientIds,
                    type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
                    category: NOTIFICATION_CATEGORIES.STORY,
                    title: "Large follower batch",
                    message: "Batch chunking verification for 1005 recipients",
                    link: "/story/batch-test/chapter/1",
                    targetType: NOTIFICATION_TARGET_TYPES.CHAPTER,
                    targetId,
                    buildDedupeKey: (recipientId) => `${batchTag}:${recipientId}`,
                })

                assert.equal(firstPass.insertedCount, 1005)

                const storedDocs = await Notification.find({
                    dedupeKey: { $regex: `^${batchTag}:` },
                })
                    .select("isRead readAt")
                    .lean()

                assert.equal(storedDocs.length, 1005)
                assert.equal(
                    storedDocs.every((doc) => doc.isRead === false && doc.readAt === null),
                    true
                )

                const replayPass = await createNotificationsForRecipients({
                    recipients: syntheticRecipientIds,
                    type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
                    category: NOTIFICATION_CATEGORIES.STORY,
                    title: "Large follower batch",
                    message: "Batch chunking verification for 1005 recipients",
                    link: "/story/batch-test/chapter/1",
                    targetType: NOTIFICATION_TARGET_TYPES.CHAPTER,
                    targetId,
                    buildDedupeKey: (recipientId) => `${batchTag}:${recipientId}`,
                })

                assert.equal(replayPass.insertedCount, 0)
            } finally {
                await Notification.deleteMany({
                    dedupeKey: { $regex: `^${batchTag}:` },
                })
            }
        })
    })

    describe("recipient isolation, mark-read idempotency, and empty edge cases", () => {
        it("blocks cross-recipient mark-as-read tampering and preserves readAt idempotency", async () => {
            const ownerUser = await createTrackedUser({ label: "owner" })
            const otherUser = await createTrackedUser({ label: "other" })
            const targetId = new mongoose.Types.ObjectId()

            const ownerKey = `${RUN_PREFIX}:owner_item`
            const otherKey = `${RUN_PREFIX}:other_item`

            await createNotificationsForRecipients({
                recipients: [ownerUser._id],
                type: NOTIFICATION_TYPES.BLOG_APPROVED,
                category: NOTIFICATION_CATEGORIES.MODERATION,
                title: "Owner alert",
                message: "Owned strictly by ownerUser",
                link: "/blog/owner-blog",
                targetType: NOTIFICATION_TARGET_TYPES.BLOG,
                targetId,
                buildDedupeKey: () => ownerKey,
            })

            await createNotificationsForRecipients({
                recipients: [otherUser._id],
                type: NOTIFICATION_TYPES.BLOG_APPROVED,
                category: NOTIFICATION_CATEGORIES.MODERATION,
                title: "Other alert",
                message: "Owned strictly by otherUser",
                link: "/blog/other-blog",
                targetType: NOTIFICATION_TARGET_TYPES.BLOG,
                targetId,
                buildDedupeKey: () => otherKey,
            })

            const ownerNotification = await Notification.findOne({ dedupeKey: ownerKey }).lean()
            const otherNotification = await Notification.findOne({ dedupeKey: otherKey }).lean()

            const crossReadAttempt = await markNotificationAsRead({
                userId: otherUser._id,
                notificationId: ownerNotification._id,
            })
            assert.equal(crossReadAttempt, null)

            const missingIdAttempt = await markNotificationAsRead({
                userId: ownerUser._id,
                notificationId: new mongoose.Types.ObjectId(),
            })
            assert.equal(missingIdAttempt, null)

            const badIdAttempt = await markNotificationAsRead({
                userId: ownerUser._id,
                notificationId: "invalid-id",
            })
            assert.equal(badIdAttempt, null)

            const stillUnreadOwner = await Notification.findById(ownerNotification._id).lean()
            assert.equal(stillUnreadOwner.isRead, false)
            assert.equal(stillUnreadOwner.readAt, null)

            const firstMark = await markNotificationAsRead({
                userId: ownerUser._id,
                notificationId: ownerNotification._id,
            })
            assert.ok(firstMark)
            assert.equal(firstMark.notification.isRead, true)
            assert.equal(firstMark.unreadCount, 0)
            assert.ok(firstMark.notification.readAt)

            await new Promise((resolve) => setTimeout(resolve, 20))

            const repeatMark = await markNotificationAsRead({
                userId: ownerUser._id,
                notificationId: ownerNotification._id,
            })
            assert.ok(repeatMark)
            assert.equal(repeatMark.notification.readAt, firstMark.notification.readAt)
            assert.equal(repeatMark.unreadCount, 0)

            const otherList = await listUserNotifications({
                userId: otherUser._id,
                page: 5,
                limit: 10,
            })
            assert.equal(otherList.notifications.length, 0)
            assert.equal(otherList.totalCount, 1)
            assert.equal(otherList.unreadCount, 1)

            const markAllOwner = await markAllNotificationsAsRead({ userId: ownerUser._id })
            assert.equal(markAllOwner.modifiedCount, 0)
            assert.equal(await getUnreadNotificationCount(otherUser._id), 1)
            assert.ok(otherNotification)
        })
    })

    describe("story and chapter publication guards", () => {
        it("skips draft stories/chapters, excludes author and banned followers, and never re-notifies on chapter edits", async () => {
            const writerUser = await createTrackedUser({
                label: "story_writer",
                roleCodes: [toDbRoleCode(ROLES.WRITER)],
            })
            const activeFollower = await createTrackedUser({
                label: "active_follower",
                roleCodes: [toDbRoleCode(ROLES.READER)],
            })
            const bannedFollower = await createTrackedUser({
                label: "banned_follower",
                roleCodes: [toDbRoleCode(ROLES.READER)],
                isBanned: true,
            })

            const followDocs = await Follow.create([
                {
                    follower: activeFollower._id,
                    following: writerUser._id,
                },
                {
                    follower: bannedFollower._id,
                    following: writerUser._id,
                },
                {
                    follower: writerUser._id,
                    following: writerUser._id,
                },
            ])
            for (const followDoc of followDocs) {
                trackedCleanupIds.followIds.push(followDoc._id)
            }

            const draftStory = await Story.create({
                title: `Draft Story ${RUN_PREFIX}`,
                slug: `${RUN_PREFIX}-draft-story`,
                synopsis: "Testing draft story notification suppression.",
                author: writerUser._id,
                status: STORY_STATUS.DRAFT,
            })
            trackedCleanupIds.storyIds.push(draftStory._id)

            const publishedChapterOnDraftStory = await Chapter.create({
                story: draftStory._id,
                chapterNumber: 1,
                title: "Chapter One Early",
                content: "cipher",
                iv: "iv",
                authTag: "tag",
                status: CHAPTER_STATUS.PUBLISHED,
            })
            trackedCleanupIds.chapterIds.push(publishedChapterOnDraftStory._id)

            const draftStoryNotify = await notifyFollowersOfPublishedChapter({
                story: draftStory,
                chapter: publishedChapterOnDraftStory,
                actorId: writerUser._id,
            })
            assert.equal(draftStoryNotify.insertedCount, 0)

            const draftChapterOnPublishedStory = await Chapter.create({
                story: draftStory._id,
                chapterNumber: 2,
                title: "Chapter Two Draft",
                content: "cipher",
                iv: "iv",
                authTag: "tag",
                status: CHAPTER_STATUS.DRAFT,
            })
            trackedCleanupIds.chapterIds.push(draftChapterOnPublishedStory._id)

            draftStory.status = STORY_STATUS.PUBLISHED
            await draftStory.save()

            const draftChapterNotify = await notifyFollowersOfPublishedChapter({
                story: draftStory,
                chapter: draftChapterOnPublishedStory,
                actorId: writerUser._id,
            })
            assert.equal(draftChapterNotify.insertedCount, 0)

            const publishStoryNotify = await notifyFollowersOfPublishedChapter({
                story: draftStory,
                chapter: publishedChapterOnDraftStory,
                actorId: writerUser._id,
            })
            assert.equal(publishStoryNotify.insertedCount, 1)

            const editReplayNotify = await notifyFollowersOfPublishedChapter({
                story: draftStory,
                chapter: publishedChapterOnDraftStory,
                actorId: writerUser._id,
            })
            assert.equal(editReplayNotify.insertedCount, 0)

            const followerNotifications = await listUserNotifications({ userId: activeFollower._id })
            assert.equal(followerNotifications.totalCount, 1)
            assert.equal(
                followerNotifications.notifications[0].link,
                `/story/${draftStory.slug}/chapter/1`
            )
            assert.equal(await getUnreadNotificationCount(bannedFollower._id), 0)
            assert.equal(await getUnreadNotificationCount(writerUser._id), 0)
        })
    })

    describe("opaque db role resolution, blog moderation, and report outcomes", () => {
        it("resolves permanent and unexpired temporary staff roles while excluding expired, banned, and excluded users", async () => {
            const futureExpiry = new Date(Date.now() + 60 * 60 * 1000)
            const pastExpiry = new Date(Date.now() - 60 * 60 * 1000)

            const permanentModerator = await createTrackedUser({
                label: "perm_mod",
                roleCodes: [toDbRoleCode(ROLES.MODERATOR)],
            })
            const tempEditor = await createTrackedUser({
                label: "temp_editor",
                roleCodes: [toDbRoleCode(ROLES.READER)],
                temporaryRoles: [
                    {
                        code: toDbRoleCode(ROLES.EDITOR),
                        expiresAt: futureExpiry,
                        reason: "shift coverage",
                    },
                ],
            })
            const expiredAdmin = await createTrackedUser({
                label: "expired_admin",
                roleCodes: [toDbRoleCode(ROLES.READER)],
                temporaryRoles: [
                    {
                        code: toDbRoleCode(ROLES.ADMIN),
                        expiresAt: pastExpiry,
                        reason: "expired grant",
                    },
                ],
            })
            const bannedAdmin = await createTrackedUser({
                label: "banned_admin",
                roleCodes: [toDbRoleCode(ROLES.ADMIN)],
                isBanned: true,
            })
            const financeOnlyUser = await createTrackedUser({
                label: "finance_only",
                roleCodes: [toDbRoleCode(ROLES.FINANCE)],
            })
            const actingModerator = await createTrackedUser({
                label: "acting_mod",
                roleCodes: [toDbRoleCode(ROLES.MODERATOR)],
            })
            const contentAuthor = await createTrackedUser({
                label: "content_author",
                roleCodes: [
                    toDbRoleCode(ROLES.WRITER),
                    toDbRoleCode(ROLES.EDITOR),
                ],
            })

            const resolvedStaffIds = await resolveReportStaffRecipientIds({
                excludeUserIds: [
                    contentAuthor._id,
                    actingModerator._id,
                ],
            })

            assert.equal(resolvedStaffIds.includes(permanentModerator._id.toString()), true)
            assert.equal(resolvedStaffIds.includes(tempEditor._id.toString()), true)
            assert.equal(resolvedStaffIds.includes(expiredAdmin._id.toString()), false)
            assert.equal(resolvedStaffIds.includes(bannedAdmin._id.toString()), false)
            assert.equal(resolvedStaffIds.includes(financeOnlyUser._id.toString()), false)
            assert.equal(resolvedStaffIds.includes(actingModerator._id.toString()), false)
            assert.equal(resolvedStaffIds.includes(contentAuthor._id.toString()), false)
        })

        it("suppresses author notification on unflagged dismiss and notifies author on flagged dismiss and enforcement", async () => {
            const authorUser = await createTrackedUser({
                label: "report_author",
                roleCodes: [toDbRoleCode(ROLES.WRITER)],
            })
            const actingModerator = await createTrackedUser({
                label: "resolving_mod",
                roleCodes: [toDbRoleCode(ROLES.MODERATOR)],
            })
            const peerEditor = await createTrackedUser({
                label: "peer_editor",
                roleCodes: [toDbRoleCode(ROLES.EDITOR)],
            })

            const blogDoc = await Blog.create({
                title: `Moderated Blog ${RUN_PREFIX}`,
                slug: `${RUN_PREFIX}-moderated-blog`,
                content: "Some editorial blog body content for testing notifications.",
                author: authorUser._id,
                status: "published",
            })
            trackedCleanupIds.blogIds.push(blogDoc._id)

            /* unflagged dismiss must not notify the author */
            await notifyReportResolved({
                targetType: "blog",
                targetId: blogDoc._id,
                targetSlug: blogDoc.slug,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                decision: "dismiss",
                note: "Unflagged false alarm",
                wasFlagged: false,
                actorId: actingModerator._id,
                eventId: `${RUN_PREFIX}_dismiss_unflagged`,
            })

            assert.equal(await getUnreadNotificationCount(authorUser._id), 0)
            assert.equal(await getUnreadNotificationCount(actingModerator._id), 0)
            assert.ok((await getUnreadNotificationCount(peerEditor._id)) >= 1)

            /* flagged dismiss clears review flag and must notify the author */
            await notifyReportResolved({
                targetType: "blog",
                targetId: blogDoc._id,
                targetSlug: blogDoc.slug,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                decision: "dismiss",
                note: "Flag cleared after review",
                wasFlagged: true,
                actorId: actingModerator._id,
                eventId: `${RUN_PREFIX}_dismiss_flagged`,
            })

            await notifyReportResolved({
                targetType: "blog",
                targetId: blogDoc._id,
                targetSlug: blogDoc.slug,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                decision: "remove",
                note: "Policy violation",
                wasFlagged: true,
                actorId: actingModerator._id,
                eventId: `${RUN_PREFIX}_remove`,
            })

            await notifyReportResolved({
                targetType: "blog",
                targetId: blogDoc._id,
                targetSlug: blogDoc.slug,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                decision: "ban",
                note: "Severe repeat abuse",
                wasFlagged: true,
                actorId: actingModerator._id,
                eventId: `${RUN_PREFIX}_ban`,
            })

            const authorInbox = await listUserNotifications({ userId: authorUser._id })
            assert.equal(authorInbox.totalCount, 3)

            const authorLinks = authorInbox.notifications.map((item) => item.link)
            assert.equal(authorLinks.includes(`/blog/${blogDoc.slug}`), true)
            assert.equal(authorLinks.includes("/write/my-blogs"), true)
            assert.equal(authorLinks.includes("/settings"), true)

            /* escalation deduplication check */
            const escalationFirst = await notifyReportEscalated({
                targetType: "blog",
                targetId: blogDoc._id,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                reportCount: 5,
                actorId: actingModerator._id,
                escalationKey: `${RUN_PREFIX}_esc_1`,
            })
            const escalationReplay = await notifyReportEscalated({
                targetType: "blog",
                targetId: blogDoc._id,
                targetTitle: blogDoc.title,
                targetAuthorId: authorUser._id,
                reportCount: 5,
                actorId: actingModerator._id,
                escalationKey: `${RUN_PREFIX}_esc_1`,
            })
            assert.ok(escalationFirst.insertedCount >= 1)
            assert.equal(escalationReplay.insertedCount, 0)
        })

        it("rejects unsupported blog moderation outcomes and keeps moderation eventId idempotent", async () => {
            const authorUser = await createTrackedUser({
                label: "mod_author",
                roleCodes: [toDbRoleCode(ROLES.WRITER)],
            })
            const moderatorUser = await createTrackedUser({
                label: "mod_actor",
                roleCodes: [toDbRoleCode(ROLES.MODERATOR)],
            })

            const blogDoc = await Blog.create({
                title: `Moderation Outcome Blog ${RUN_PREFIX}`,
                slug: `${RUN_PREFIX}-mod-outcome`,
                content: "Blog content used for moderation notification checks.",
                author: authorUser._id,
                status: "pending",
            })
            trackedCleanupIds.blogIds.push(blogDoc._id)

            await assert.rejects(
                () => notifyAuthorOfBlogModeration({
                    blog: blogDoc,
                    outcome: "bogus_outcome",
                    actorId: moderatorUser._id,
                    eventId: `${RUN_PREFIX}_bad_outcome`,
                }),
                /unsupported blog moderation outcome/i
            )

            const sameEventId = `${RUN_PREFIX}_rev_1`
            const firstRevision = await notifyAuthorOfBlogModeration({
                blog: blogDoc,
                outcome: "needs_revision",
                note: "Tighten opening section",
                actorId: moderatorUser._id,
                eventId: sameEventId,
            })
            const replayRevision = await notifyAuthorOfBlogModeration({
                blog: blogDoc,
                outcome: "needs_revision",
                note: "Tighten opening section",
                actorId: moderatorUser._id,
                eventId: sameEventId,
            })

            assert.equal(firstRevision.insertedCount, 1)
            assert.equal(replayRevision.insertedCount, 0)
        })
    })

    describe("in-app-only guarantee and ui/route/dock structural contracts", () => {
        it("never imports or calls email/smtp transports anywhere in app, lib, or components", () => {
            const sourceFiles = [
                ...collectSourceFiles("app"),
                ...collectSourceFiles("lib"),
                ...collectSourceFiles("components"),
            ]

            for (const filePath of sourceFiles) {
                const fileContents = readWorkspaceFile(filePath)
                assert.equal(
                    /nodemailer|createTransport|sendEmail|smtp/i.test(fileContents),
                    false,
                    `unexpected email transport reference found in ${filePath}`
                )
            }
        })

        it("enforces route protection, 401/403 api guards, keepalive view link, and <=5 mobile dock buttons", () => {
            assert.equal(PROTECTED_ROUTES.includes(ROUTES.NOTIFICATIONS), true)

            const apiRoutePaths = [
                "app/api/notifications/route.js",
                "app/api/notifications/unread-count/route.js",
                "app/api/notifications/[id]/read/route.js",
                "app/api/notifications/read-all/route.js",
            ]

            for (const apiPath of apiRoutePaths) {
                const routeSource = readWorkspaceFile(apiPath)
                assert.match(routeSource, /401/)
                assert.match(routeSource, /403/)
                assert.match(routeSource, /isBanned/)
            }

            const inboxClientSource = readWorkspaceFile("components/notification/notifications-inbox-client.jsx")
            assert.match(inboxClientSource, /keepalive:\s*true/)
            assert.match(inboxClientSource, /View →/)
            assert.match(inboxClientSource, /emitUnreadNotificationsUpdate/)

            const navClientSource = readWorkspaceFile("components/layout/app-navigation-client.jsx")
            assert.match(navClientSource, /NOTIFICATIONS_UPDATED_EVENT/)
            assert.match(navClientSource, /\.slice\(0,\s*4\)/)
            assert.match(navClientSource, /Mobile navigation dock/)
        })
    })
})
