/**
 * notifications feature black-box acceptance tests — tests/notifications-acceptance.test.js
 *
 * verifies phase 2 feature #3 (notifications) end-to-end across static standards,
 * mongodb domain triggers, recipient isolation, api authorization, and ssr shell badges.
 */

import "../scripts/seed-loader.js"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path"
import {
    after,
    before,
    describe,
    it,
} from "node:test"
import { SignJWT } from "jose"

const TEST_PORT = 3101
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`
const PROJECT_ROOT = process.cwd()

let mongooseModule
let connectToDatabase
let getAuthSecret
let toDbRoleCode
let ROLES
let SESSION_CONFIG
let REPORT_ESCALATION_THRESHOLD
let NOTIFICATION_CATEGORIES
let NOTIFICATION_TYPES
let User
let Follow
let Story
let Chapter
let Blog
let Report
let Notification
let createNotificationsForRecipients
let notifyFollowersOfPublishedChapter
let notifyAuthorOfBlogModeration
let resolveReportStaffRecipientIds
let notifyReportEscalated
let notifyReportResolved
let getUnreadNotificationCount
let listUserNotifications
let markNotificationAsRead
let markAllNotificationsAsRead

const testRunSuffix = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
const createdUserIds = []
const createdStoryIds = []
const createdChapterIds = []
const createdBlogIds = []
const createdTargetIds = []
const createdNotificationIds = []

let serverProcess = null

/**
 * sleeps for the given number of milliseconds.
 *
 * @param {number} durationMs — delay in milliseconds
 * @returns {Promise<void>} resolves after delay
 */
function delay(durationMs) {
    return new Promise((resolve) => {
        setTimeout(resolve, durationMs)
    })
}

/**
 * creates an isolated test user document and registers it for cleanup.
 *
 * @param {Object} options — user configuration
 * @param {string} options.label — unique label prefix
 * @param {string[]} options.roleKeys — logical role keys to map to db codes
 * @param {boolean} [options.isBanned=false] — suspension flag
 * @param {Array<Object>} [options.temporaryRoles=[]] — temporary role grants
 * @returns {Promise<Object>} saved mongoose user document
 */
async function createTestUser({
    label,
    roleKeys,
    isBanned = false,
    temporaryRoles = [],
}) {
    const safeTag = `${label}-${testRunSuffix}`.toLowerCase()
    const dbRoles = roleKeys.map((roleKey) => toDbRoleCode(roleKey))

    const userDoc = await User.create({
        name: `Test ${label}`,
        username: `t-${safeTag}`.slice(0, 28),
        email: `${safeTag}@notif-test.local`,
        password: "hashed-test-password-placeholder",
        roles: dbRoles,
        temporaryRoles,
        isEmailVerified: true,
        isBanned,
    })

    createdUserIds.push(userDoc._id)
    return userDoc
}

/**
 * creates a signed session cookie header value for an authenticated http request.
 *
 * @param {Object} userDoc — user document
 * @param {string[]} logicalRoles — logical role keys encoded in session token
 * @returns {Promise<string>} cookie header string
 */
async function buildAuthCookie(userDoc, logicalRoles) {
    const encodedKey = new TextEncoder().encode(getAuthSecret())
    const token = await new SignJWT({
        userId: userDoc._id.toString(),
        roles: logicalRoles,
        role: logicalRoles[0] || ROLES.READER,
        expiresAt: new Date(Date.now() + SESSION_CONFIG.DURATION_MS).toISOString(),
    })
        .setProtectedHeader({ alg: SESSION_CONFIG.JWT_ALGORITHM })
        .setIssuedAt()
        .setExpirationTime(SESSION_CONFIG.EXPIRATION_STRING)
        .sign(encodedKey)

    return `${SESSION_CONFIG.COOKIE_NAME}=${token}`
}

/**
 * spawns next.js production server on the dedicated acceptance test port and waits until ready.
 *
 * @returns {Promise<void>} resolves once http server accepts requests
 */
async function startNextServer() {
    const serverLogs = []
    serverProcess = spawn(
        process.execPath,
        [
            path.join(PROJECT_ROOT, "node_modules", "next", "dist", "bin", "next"),
            "start",
            "-p",
            String(TEST_PORT),
            "-H",
            "127.0.0.1",
        ],
        {
            cwd: PROJECT_ROOT,
            env: {
                ...process.env,
                NODE_ENV: "production",
            },
            stdio: [
                "ignore",
                "pipe",
                "pipe",
            ],
        }
    )

    serverProcess.stdout?.on("data", (chunk) => {
        serverLogs.push(chunk.toString())
    })
    serverProcess.stderr?.on("data", (chunk) => {
        serverLogs.push(chunk.toString())
    })

    const deadline = Date.now() + 30000
    while (Date.now() < deadline) {
        if (serverProcess.exitCode !== null) {
            throw new Error(`next start exited prematurely (${serverProcess.exitCode}): ${serverLogs.join("")}`)
        }

        try {
            const probeResponse = await fetch(`${BASE_URL}/api/notifications/unread-count`, {
                redirect: "manual",
            })
            if (probeResponse.status === 401 || probeResponse.status === 200) {
                return
            }
        } catch {
            /* server still binding port */
        }

        await delay(250)
    }

    throw new Error(`timed out waiting for next start on port ${TEST_PORT}: ${serverLogs.join("")}`)
}

/**
 * terminates the spawned next.js server cleanly.
 *
 * @returns {Promise<void>} resolves when child process exits
 */
async function stopNextServer() {
    if (!serverProcess || serverProcess.exitCode !== null) {
        serverProcess = null
        return
    }

    await new Promise((resolve) => {
        const forceKillTimer = setTimeout(() => {
            if (serverProcess && serverProcess.exitCode === null) {
                serverProcess.kill("SIGKILL")
            }
            resolve()
        }, 5000)

        serverProcess.once("exit", () => {
            clearTimeout(forceKillTimer)
            resolve()
        })

        serverProcess.kill("SIGTERM")
    })

    serverProcess = null
}

/**
 * removes all synthetic test documents and notifications created during this suite.
 *
 * @returns {Promise<void>} resolves when cleanup completes
 */
async function cleanupTestRecords() {
    if (!connectToDatabase) {
        return
    }

    await connectToDatabase()

    if (createdNotificationIds.length > 0 || createdTargetIds.length > 0 || createdUserIds.length > 0) {
        await Notification.deleteMany({
            $or: [
                { _id: { $in: createdNotificationIds } },
                { targetId: { $in: createdTargetIds } },
                { recipient: { $in: createdUserIds } },
                { actor: { $in: createdUserIds } },
            ],
        })
    }

    if (createdUserIds.length > 0) {
        await Follow.deleteMany({
            $or: [
                { follower: { $in: createdUserIds } },
                { following: { $in: createdUserIds } },
            ],
        })
    }

    if (createdTargetIds.length > 0 || createdUserIds.length > 0) {
        await Report.deleteMany({
            $or: [
                { targetId: { $in: createdTargetIds } },
                { reporter: { $in: createdUserIds } },
            ],
        })
    }

    if (createdChapterIds.length > 0 || createdStoryIds.length > 0) {
        await Chapter.deleteMany({
            $or: [
                { _id: { $in: createdChapterIds } },
                { story: { $in: createdStoryIds } },
            ],
        })
    }

    if (createdStoryIds.length > 0) {
        await Story.deleteMany({
            _id: { $in: createdStoryIds },
        })
    }

    if (createdBlogIds.length > 0) {
        await Blog.deleteMany({
            _id: { $in: createdBlogIds },
        })
    }

    if (createdUserIds.length > 0) {
        await User.deleteMany({
            _id: { $in: createdUserIds },
        })
    }
}

before(async () => {
    const [
        mongoosePkg,
        connectPkg,
        roleMapperPkg,
        rolesPkg,
        serverEnvPkg,
        reportConstPkg,
        notifConstPkg,
        userModelPkg,
        followModelPkg,
        storyModelPkg,
        chapterModelPkg,
        blogModelPkg,
        reportModelPkg,
        notifModelPkg,
        notifServicePkg,
    ] = await Promise.all([
        import("mongoose"),
        import("@/lib/db/connect"),
        import("@/lib/auth/role-mapper"),
        import("@/lib/constants/roles"),
        import("@/lib/constants/server-env"),
        import("@/lib/constants/report"),
        import("@/lib/constants/notifications"),
        import("@/lib/db/models/user"),
        import("@/lib/db/models/follow"),
        import("@/lib/db/models/story"),
        import("@/lib/db/models/chapter"),
        import("@/lib/db/models/blog"),
        import("@/lib/db/models/report"),
        import("@/lib/db/models/notification"),
        import("@/lib/notification/service"),
    ])

    mongooseModule = mongoosePkg.default
    connectToDatabase = connectPkg.default
    toDbRoleCode = roleMapperPkg.toDbRoleCode
    ROLES = rolesPkg.ROLES
    SESSION_CONFIG = serverEnvPkg.SESSION_CONFIG
    getAuthSecret = serverEnvPkg.getAuthSecret
    REPORT_ESCALATION_THRESHOLD = reportConstPkg.REPORT_ESCALATION_THRESHOLD
    NOTIFICATION_CATEGORIES = notifConstPkg.NOTIFICATION_CATEGORIES
    NOTIFICATION_TYPES = notifConstPkg.NOTIFICATION_TYPES
    User = userModelPkg.default
    Follow = followModelPkg.default
    Story = storyModelPkg.default
    Chapter = chapterModelPkg.default
    Blog = blogModelPkg.default
    Report = reportModelPkg.default
    Notification = notifModelPkg.default
    createNotificationsForRecipients = notifServicePkg.createNotificationsForRecipients
    notifyFollowersOfPublishedChapter = notifServicePkg.notifyFollowersOfPublishedChapter
    notifyAuthorOfBlogModeration = notifServicePkg.notifyAuthorOfBlogModeration
    resolveReportStaffRecipientIds = notifServicePkg.resolveReportStaffRecipientIds
    notifyReportEscalated = notifServicePkg.notifyReportEscalated
    notifyReportResolved = notifServicePkg.notifyReportResolved
    getUnreadNotificationCount = notifServicePkg.getUnreadNotificationCount
    listUserNotifications = notifServicePkg.listUserNotifications
    markNotificationAsRead = notifServicePkg.markNotificationAsRead
    markAllNotificationsAsRead = notifServicePkg.markAllNotificationsAsRead

    await connectToDatabase()
    await Notification.syncIndexes()
})

after(async () => {
    await stopNextServer()
    await cleanupTestRecords()

    if (mongooseModule?.connection?.readyState === 1) {
        await mongooseModule.disconnect()
    }
})

describe("notification channel, trigger wiring, and framework compliance", () => {
    it("enforces in-app only delivery with zero email or smtp imports", async () => {
        const filesToInspect = [
            "lib/constants/notifications.js",
            "lib/db/models/notification.js",
            "lib/notification/validation.js",
            "lib/notification/service.js",
            "lib/actions/notification/mark-notification-read-action.js",
            "lib/actions/notification/mark-all-notifications-read-action.js",
            "app/api/notifications/route.js",
            "app/api/notifications/unread-count/route.js",
            "app/api/notifications/read-all/route.js",
            "app/api/notifications/[id]/read/route.js",
            "app/(main)/notifications/page.jsx",
            "components/notification/notifications-inbox-client.jsx",
            "components/notification/top-bar-notification-bell.jsx",
            "lib/actions/story/create-chapter-action.js",
            "lib/actions/story/update-chapter-action.js",
            "lib/actions/story/update-story-action.js",
            "lib/actions/moderation/approve-blog-action.js",
            "lib/actions/moderation/reject-blog-action.js",
            "lib/actions/moderation/request-revision-action.js",
            "lib/actions/report/submit-report-action.js",
            "lib/actions/report/resolve-report-action.js",
        ]

        const forbiddenEmailPattern = /\b(nodemailer|createTransport|sendMail|sendEmail|SMTP_HOST|SMTP_USER|SMTP_PASS)\b/i

        for (const relativePath of filesToInspect) {
            const fileContent = await fs.readFile(path.join(PROJECT_ROOT, relativePath), "utf8")
            assert.equal(
                forbiddenEmailPattern.test(fileContent),
                false,
                `unexpected email/smtp reference in ${relativePath}`
            )
        }
    })

    it("wires notification triggers into all story, moderation, and report actions", async () => {
        const expectedTriggerMap = [
            {
                filePath: "lib/actions/story/create-chapter-action.js",
                symbol: "notifyFollowersOfPublishedChapter",
            },
            {
                filePath: "lib/actions/story/update-chapter-action.js",
                symbol: "notifyFollowersOfPublishedChapter",
            },
            {
                filePath: "lib/actions/story/update-story-action.js",
                symbol: "notifyFollowersOfPublishedChapter",
            },
            {
                filePath: "lib/actions/moderation/approve-blog-action.js",
                symbol: "notifyAuthorOfBlogModeration",
            },
            {
                filePath: "lib/actions/moderation/reject-blog-action.js",
                symbol: "notifyAuthorOfBlogModeration",
            },
            {
                filePath: "lib/actions/moderation/request-revision-action.js",
                symbol: "notifyAuthorOfBlogModeration",
            },
            {
                filePath: "lib/actions/report/submit-report-action.js",
                symbol: "notifyReportEscalated",
            },
            {
                filePath: "lib/actions/report/resolve-report-action.js",
                symbol: "notifyReportResolved",
            },
        ]

        for (const entry of expectedTriggerMap) {
            const actionSource = await fs.readFile(path.join(PROJECT_ROOT, entry.filePath), "utf8")
            assert.ok(
                actionSource.includes(entry.symbol),
                `${entry.filePath} must call ${entry.symbol}`
            )
        }
    })

    it("complies with next.js 16 cacheComponents and EditorialPageView on /notifications", async () => {
        const pageSource = await fs.readFile(
            path.join(PROJECT_ROOT, "app/(main)/notifications/page.jsx"),
            "utf8"
        )

        assert.ok(pageSource.includes("export const instant = false"))
        assert.ok(pageSource.includes("<EditorialPageView>"))
        assert.ok(pageSource.includes("<Suspense"))
        assert.ok(pageSource.includes("await connection()"))
    })
})

describe("mongodb notification domain triggers and recipient rules", () => {
    it("notifies active followers on published chapters, excludes author and banned users, and deduplicates retries", async () => {
        const writerUser = await createTestUser({
            label: "chap-writer",
            roleKeys: [ROLES.WRITER],
        })
        const activeFollower = await createTestUser({
            label: "chap-follower-active",
            roleKeys: [ROLES.READER],
        })
        const bannedFollower = await createTestUser({
            label: "chap-follower-banned",
            roleKeys: [ROLES.READER],
            isBanned: true,
        })

        await Follow.create([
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

        const draftStory = await Story.create({
            title: `Draft Chronicle ${testRunSuffix}`,
            slug: `draft-chronicle-${testRunSuffix}`,
            synopsis: "A serialized draft story used for testing chapter notification preconditions.",
            author: writerUser._id,
            status: "draft",
        })
        createdStoryIds.push(draftStory._id)

        const draftStoryChapter = await Chapter.create({
            story: draftStory._id,
            chapterNumber: 1,
            title: "Prelude",
            content: "encrypted-placeholder",
            iv: "000000000000000000000000",
            authTag: "00000000000000000000000000000000",
            status: "published",
        })
        createdChapterIds.push(draftStoryChapter._id)
        createdTargetIds.push(draftStoryChapter._id)

        const onDraftStoryResult = await notifyFollowersOfPublishedChapter({
            story: draftStory,
            chapter: draftStoryChapter,
            actorId: writerUser._id,
        })
        assert.equal(onDraftStoryResult.insertedCount, 0)

        const publishedStory = await Story.create({
            title: `Starlight Archive ${testRunSuffix}`,
            slug: `starlight-archive-${testRunSuffix}`,
            synopsis: "A published serialized story used for testing follower chapter alerts.",
            author: writerUser._id,
            status: "published",
            publishedAt: new Date(),
        })
        createdStoryIds.push(publishedStory._id)

        const draftChapter = await Chapter.create({
            story: publishedStory._id,
            chapterNumber: 1,
            title: "Unpublished Draft",
            content: "encrypted-placeholder",
            iv: "000000000000000000000000",
            authTag: "00000000000000000000000000000000",
            status: "draft",
        })
        createdChapterIds.push(draftChapter._id)
        createdTargetIds.push(draftChapter._id)

        const onDraftChapterResult = await notifyFollowersOfPublishedChapter({
            story: publishedStory,
            chapter: draftChapter,
            actorId: writerUser._id,
        })
        assert.equal(onDraftChapterResult.insertedCount, 0)

        const publishedChapter = await Chapter.create({
            story: publishedStory._id,
            chapterNumber: 2,
            title: "Lanterns Over Harbor",
            content: "encrypted-placeholder",
            iv: "000000000000000000000000",
            authTag: "00000000000000000000000000000000",
            status: "published",
        })
        createdChapterIds.push(publishedChapter._id)
        createdTargetIds.push(publishedChapter._id)

        const firstPublishResult = await notifyFollowersOfPublishedChapter({
            story: publishedStory,
            chapter: publishedChapter,
            actorId: writerUser._id,
        })
        assert.equal(firstPublishResult.insertedCount, 1)

        const followerNotifications = await Notification.find({
            recipient: activeFollower._id,
            targetId: publishedChapter._id,
        }).lean()
        assert.equal(followerNotifications.length, 1)
        assert.equal(followerNotifications[0].type, NOTIFICATION_TYPES.CHAPTER_PUBLISHED)
        assert.equal(followerNotifications[0].category, NOTIFICATION_CATEGORIES.STORY)
        assert.equal(followerNotifications[0].isRead, false)
        assert.equal(followerNotifications[0].link, `/story/${publishedStory.slug}/chapter/2`)
        assert.equal(followerNotifications[0].metadata.storyTitle, publishedStory.title)
        assert.equal(followerNotifications[0].metadata.chapterNumber, 2)

        const bannedCount = await Notification.countDocuments({ recipient: bannedFollower._id })
        const selfCount = await Notification.countDocuments({ recipient: writerUser._id })
        assert.equal(bannedCount, 0)
        assert.equal(selfCount, 0)

        /* simulate subsequent chapter edit — dedupeKey prevents duplicate notification */
        const retryResult = await notifyFollowersOfPublishedChapter({
            story: publishedStory,
            chapter: publishedChapter,
            actorId: writerUser._id,
        })
        assert.equal(retryResult.insertedCount, 0)
        assert.equal(
            await Notification.countDocuments({
                recipient: activeFollower._id,
                targetId: publishedChapter._id,
            }),
            1
        )
    })

    it("notifies blog authors for approved, rejected, and needs_revision outcomes", async () => {
        const blogAuthor = await createTestUser({
            label: "blog-author",
            roleKeys: [ROLES.WRITER],
        })
        const moderatorUser = await createTestUser({
            label: "blog-mod",
            roleKeys: [ROLES.MODERATOR],
        })

        const blogDoc = await Blog.create({
            title: `Editorial Craft ${testRunSuffix}`,
            slug: `editorial-craft-${testRunSuffix}`,
            content: "Sample long-form essay content for moderation notification verification.",
            author: blogAuthor._id,
            status: "pending",
        })
        createdBlogIds.push(blogDoc._id)
        createdTargetIds.push(blogDoc._id)

        const approvedEventId = new mongooseModule.Types.ObjectId().toString()
        const approvedResult = await notifyAuthorOfBlogModeration({
            blog: blogDoc,
            outcome: "approved",
            actorId: moderatorUser._id,
            eventId: approvedEventId,
        })
        assert.equal(approvedResult.insertedCount, 1)

        /* duplicate retry with same eventId must not duplicate */
        const approvedRetry = await notifyAuthorOfBlogModeration({
            blog: blogDoc,
            outcome: "approved",
            actorId: moderatorUser._id,
            eventId: approvedEventId,
        })
        assert.equal(approvedRetry.insertedCount, 0)

        const revisionResult = await notifyAuthorOfBlogModeration({
            blog: blogDoc,
            outcome: "needs_revision",
            note: "Please tighten the opening section and cite sources.",
            actorId: moderatorUser._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })
        assert.equal(revisionResult.insertedCount, 1)

        const rejectedResult = await notifyAuthorOfBlogModeration({
            blog: blogDoc,
            outcome: "rejected",
            note: "Submission violates originality policy.",
            actorId: moderatorUser._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })
        assert.equal(rejectedResult.insertedCount, 1)

        const authorAlerts = await Notification.find({
            recipient: blogAuthor._id,
            targetId: blogDoc._id,
        }).lean()
        assert.equal(authorAlerts.length, 3)

        const approvedAlert = authorAlerts.find((item) => item.type === NOTIFICATION_TYPES.BLOG_APPROVED)
        const revisionAlert = authorAlerts.find((item) => item.type === NOTIFICATION_TYPES.BLOG_REVISION_REQUESTED)
        const rejectedAlert = authorAlerts.find((item) => item.type === NOTIFICATION_TYPES.BLOG_REJECTED)

        assert.ok(approvedAlert)
        assert.equal(approvedAlert.category, NOTIFICATION_CATEGORIES.MODERATION)
        assert.equal(approvedAlert.link, `/blog/${blogDoc.slug}`)

        assert.ok(revisionAlert)
        assert.equal(revisionAlert.link, `/write/${blogDoc._id.toString()}`)
        assert.ok(revisionAlert.message.includes("tighten the opening section"))

        assert.ok(rejectedAlert)
        assert.equal(rejectedAlert.link, `/write/${blogDoc._id.toString()}`)
        assert.ok(rejectedAlert.message.includes("originality policy"))
    })

    it("resolves active staff via opaque role codes and temporary roles and dispatches report alerts", async () => {
        const contentAuthor = await createTestUser({
            label: "report-author",
            roleKeys: [ROLES.WRITER],
        })
        const reporterUser = await createTestUser({
            label: "report-reporter",
            roleKeys: [ROLES.READER],
        })
        const editorStaff = await createTestUser({
            label: "report-editor",
            roleKeys: [ROLES.EDITOR],
        })
        const moderatorStaff = await createTestUser({
            label: "report-mod",
            roleKeys: [ROLES.MODERATOR],
        })
        const adminStaff = await createTestUser({
            label: "report-admin",
            roleKeys: [ROLES.ADMIN],
        })
        const tempModStaff = await createTestUser({
            label: "report-temp-mod",
            roleKeys: [ROLES.READER],
            temporaryRoles: [
                {
                    code: toDbRoleCode(ROLES.MODERATOR),
                    expiresAt: new Date(Date.now() + 3600000),
                    reason: "weekend queue coverage",
                },
            ],
        })
        const expiredTempMod = await createTestUser({
            label: "report-expired-mod",
            roleKeys: [ROLES.READER],
            temporaryRoles: [
                {
                    code: toDbRoleCode(ROLES.MODERATOR),
                    expiresAt: new Date(Date.now() - 3600000),
                    reason: "expired grant",
                },
            ],
        })
        const bannedMod = await createTestUser({
            label: "report-banned-mod",
            roleKeys: [ROLES.MODERATOR],
            isBanned: true,
        })
        const supportUser = await createTestUser({
            label: "report-support",
            roleKeys: [ROLES.SUPPORT],
        })

        const resolvedStaffIds = await resolveReportStaffRecipientIds({
            excludeUserIds: [
                contentAuthor._id,
                reporterUser._id,
            ],
        })

        assert.ok(resolvedStaffIds.includes(editorStaff._id.toString()))
        assert.ok(resolvedStaffIds.includes(moderatorStaff._id.toString()))
        assert.ok(resolvedStaffIds.includes(adminStaff._id.toString()))
        assert.ok(resolvedStaffIds.includes(tempModStaff._id.toString()))
        assert.equal(resolvedStaffIds.includes(expiredTempMod._id.toString()), false)
        assert.equal(resolvedStaffIds.includes(bannedMod._id.toString()), false)
        assert.equal(resolvedStaffIds.includes(supportUser._id.toString()), false)
        assert.equal(resolvedStaffIds.includes(contentAuthor._id.toString()), false)
        assert.equal(resolvedStaffIds.includes(reporterUser._id.toString()), false)

        const reportedBlog = await Blog.create({
            title: `Disputed Essay ${testRunSuffix}`,
            slug: `disputed-essay-${testRunSuffix}`,
            content: "Published essay content used to verify report escalation and resolution notifications.",
            author: contentAuthor._id,
            status: "published",
            publishedAt: new Date(),
        })
        createdBlogIds.push(reportedBlog._id)
        createdTargetIds.push(reportedBlog._id)

        const escalationKey = new mongooseModule.Types.ObjectId().toString()
        const escalationResult = await notifyReportEscalated({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            reportCount: REPORT_ESCALATION_THRESHOLD,
            actorId: reporterUser._id,
            escalationKey,
        })
        assert.ok(escalationResult.insertedCount >= 4)

        const escalatedForTempMod = await Notification.findOne({
            recipient: tempModStaff._id,
            targetId: reportedBlog._id,
            type: NOTIFICATION_TYPES.REPORT_ESCALATED,
        }).lean()
        assert.ok(escalatedForTempMod)
        assert.equal(escalatedForTempMod.category, NOTIFICATION_CATEGORIES.REPORT)
        assert.equal(escalatedForTempMod.link, `/admin/reports/blog/${reportedBlog._id.toString()}`)
        assert.equal(escalatedForTempMod.metadata.reportCount, REPORT_ESCALATION_THRESHOLD)

        /* author and reporter must not receive escalation notice */
        assert.equal(
            await Notification.countDocuments({
                recipient: contentAuthor._id,
                targetId: reportedBlog._id,
                type: NOTIFICATION_TYPES.REPORT_ESCALATED,
            }),
            0
        )

        /* dismiss when not flagged skips author, notifies fellow staff excluding acting resolver */
        const unflaggedDismissEvent = new mongooseModule.Types.ObjectId().toString()
        await notifyReportResolved({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetSlug: reportedBlog.slug,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            decision: "dismiss",
            note: "Reviewed and found compliant.",
            wasFlagged: false,
            actorId: moderatorStaff._id,
            eventId: unflaggedDismissEvent,
        })

        assert.equal(
            await Notification.countDocuments({
                recipient: contentAuthor._id,
                targetId: reportedBlog._id,
                type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            }),
            0
        )
        assert.equal(
            await Notification.countDocuments({
                recipient: moderatorStaff._id,
                targetId: reportedBlog._id,
                type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            }),
            0
        )
        assert.equal(
            await Notification.countDocuments({
                recipient: editorStaff._id,
                targetId: reportedBlog._id,
                type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            }),
            1
        )

        /* dismiss when flagged notifies author that review flag was cleared */
        await notifyReportResolved({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetSlug: reportedBlog.slug,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            decision: "dismiss",
            note: "Flag cleared after review.",
            wasFlagged: true,
            actorId: moderatorStaff._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })

        /* warn / remove / ban outcomes notify author with expected links */
        await notifyReportResolved({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetSlug: reportedBlog.slug,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            decision: "warn",
            note: "Mind citation guidelines.",
            wasFlagged: true,
            actorId: moderatorStaff._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })

        await notifyReportResolved({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetSlug: reportedBlog.slug,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            decision: "remove",
            note: "Removed for spam.",
            wasFlagged: true,
            actorId: moderatorStaff._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })

        await notifyReportResolved({
            targetType: "blog",
            targetId: reportedBlog._id,
            targetSlug: reportedBlog.slug,
            targetTitle: reportedBlog.title,
            targetAuthorId: contentAuthor._id,
            decision: "ban",
            note: "Repeated violations.",
            wasFlagged: true,
            actorId: moderatorStaff._id,
            eventId: new mongooseModule.Types.ObjectId().toString(),
        })

        const authorResolvedAlerts = await Notification.find({
            recipient: contentAuthor._id,
            targetId: reportedBlog._id,
            type: NOTIFICATION_TYPES.REPORT_RESOLVED,
        }).lean()
        assert.equal(authorResolvedAlerts.length, 4)

        const warnAlert = authorResolvedAlerts.find((item) => item.metadata.outcome === "warn")
        const removeAlert = authorResolvedAlerts.find((item) => item.metadata.outcome === "remove")
        const banAlert = authorResolvedAlerts.find((item) => item.metadata.outcome === "ban")
        const dismissAlert = authorResolvedAlerts.find((item) => item.metadata.outcome === "dismiss")

        assert.equal(dismissAlert.link, `/blog/${reportedBlog.slug}`)
        assert.equal(warnAlert.link, `/blog/${reportedBlog.slug}`)
        assert.equal(removeAlert.link, "/write/my-blogs")
        assert.equal(banAlert.link, "/settings")
    })
})

describe("black-box http api authorization, isolation, and ssr shell integration", () => {
    let readerA
    let readerB
    let bannedUser
    let cookieA
    let cookieB
    let cookieBanned
    let readerANotificationIds = []
    let readerBNotificationId = ""

    before(async () => {
        readerA = await createTestUser({
            label: "http-reader-a",
            roleKeys: [ROLES.READER],
        })
        readerB = await createTestUser({
            label: "http-reader-b",
            roleKeys: [ROLES.READER],
        })
        bannedUser = await createTestUser({
            label: "http-banned",
            roleKeys: [ROLES.READER],
            isBanned: true,
        })

        cookieA = await buildAuthCookie(readerA, [ROLES.READER])
        cookieB = await buildAuthCookie(readerB, [ROLES.READER])
        cookieBanned = await buildAuthCookie(bannedUser, [ROLES.READER])

        const targetStoryId = new mongooseModule.Types.ObjectId()
        const targetBlogId = new mongooseModule.Types.ObjectId()
        const targetReportId = new mongooseModule.Types.ObjectId()
        createdTargetIds.push(targetStoryId, targetBlogId, targetReportId)

        await createNotificationsForRecipients({
            recipients: [readerA._id],
            type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
            category: NOTIFICATION_CATEGORIES.STORY,
            title: "New chapter published",
            message: `Chapter 1 released in Acceptance Saga ${testRunSuffix}`,
            link: "/story/acceptance-saga/chapter/1",
            targetType: "chapter",
            targetId: targetStoryId,
            metadata: {
                storyTitle: "Acceptance Saga",
                chapterNumber: 1,
                contentType: "story",
            },
        })

        await createNotificationsForRecipients({
            recipients: [readerA._id],
            type: NOTIFICATION_TYPES.BLOG_APPROVED,
            category: NOTIFICATION_CATEGORIES.MODERATION,
            title: "Article approved and published",
            message: `Your essay ${testRunSuffix} is now live.`,
            link: "/blog/acceptance-essay",
            targetType: "blog",
            targetId: targetBlogId,
            metadata: {
                blogId: targetBlogId.toString(),
                outcome: "approved",
                contentType: "blog",
            },
        })

        await createNotificationsForRecipients({
            recipients: [readerA._id],
            type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            category: NOTIFICATION_CATEGORIES.REPORT,
            title: "Moderation warning issued",
            message: `Warning summary ${testRunSuffix}`,
            link: "/blog/acceptance-essay",
            targetType: "report",
            targetId: targetReportId,
            metadata: {
                outcome: "warn",
                note: "Keep citations accurate",
                contentType: "blog",
            },
        })

        await createNotificationsForRecipients({
            recipients: [readerB._id],
            type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
            category: NOTIFICATION_CATEGORIES.STORY,
            title: "Reader B private alert",
            message: `Private alert for B ${testRunSuffix}`,
            link: "/story/private-b/chapter/1",
            targetType: "chapter",
            targetId: targetStoryId,
        })

        const readerAList = await Notification.find({ recipient: readerA._id })
            .sort({ createdAt: -1 })
            .lean()
        const readerBDoc = await Notification.findOne({ recipient: readerB._id }).lean()

        readerANotificationIds = readerAList.map((doc) => doc._id.toString())
        readerBNotificationId = readerBDoc._id.toString()

        for (const doc of readerAList) {
            createdNotificationIds.push(doc._id)
        }
        createdNotificationIds.push(readerBDoc._id)

        await startNextServer()
    })

    it("rejects unauthenticated requests with 401 on apis and login redirect on /notifications", async () => {
        const listRes = await fetch(`${BASE_URL}/api/notifications`)
        assert.equal(listRes.status, 401)
        const listBody = await listRes.json()
        assert.equal(listBody.success, false)

        const countRes = await fetch(`${BASE_URL}/api/notifications/unread-count`)
        assert.equal(countRes.status, 401)

        const patchSingleRes = await fetch(`${BASE_URL}/api/notifications/${readerANotificationIds[0]}/read`, {
            method: "PATCH",
        })
        assert.equal(patchSingleRes.status, 401)

        const postSingleRes = await fetch(`${BASE_URL}/api/notifications/${readerANotificationIds[0]}/read`, {
            method: "POST",
        })
        assert.equal(postSingleRes.status, 401)

        const patchAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
            method: "PATCH",
        })
        assert.equal(patchAllRes.status, 401)

        const postAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
            method: "POST",
        })
        assert.equal(postAllRes.status, 401)

        const pageRes = await fetch(`${BASE_URL}/notifications`, {
            redirect: "manual",
        })
        assert.ok(pageRes.status === 307 || pageRes.status === 302)
        const locationHeader = pageRes.headers.get("location") || ""
        assert.ok(
            locationHeader.includes("/login") && locationHeader.includes("redirect=%2Fnotifications"),
            `expected redirect to /login?redirect=%2Fnotifications, got: ${locationHeader}`
        )
    })

    it("rejects banned accounts with 403 on apis and redirect on /notifications", async () => {
        const listRes = await fetch(`${BASE_URL}/api/notifications`, {
            headers: {
                cookie: cookieBanned,
            },
        })
        assert.equal(listRes.status, 403)

        const countRes = await fetch(`${BASE_URL}/api/notifications/unread-count`, {
            headers: {
                cookie: cookieBanned,
            },
        })
        assert.equal(countRes.status, 403)

        const readRes = await fetch(`${BASE_URL}/api/notifications/${readerANotificationIds[0]}/read`, {
            method: "PATCH",
            headers: {
                cookie: cookieBanned,
            },
        })
        assert.equal(readRes.status, 403)

        const readAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
            method: "PATCH",
            headers: {
                cookie: cookieBanned,
            },
        })
        assert.equal(readAllRes.status, 403)

        const pageRes = await fetch(`${BASE_URL}/notifications`, {
            headers: {
                cookie: cookieBanned,
            },
            redirect: "manual",
        })
        if (pageRes.status === 307 || pageRes.status === 302) {
            const locationHeader = pageRes.headers.get("location") || ""
            assert.ok(
                locationHeader.includes("/unauthorized"),
                `expected banned user redirect to /unauthorized, got: ${locationHeader}`
            )
        } else {
            assert.equal(pageRes.status, 200)
            const bannedHtml = await pageRes.text()
            assert.ok(
                bannedHtml.includes("/unauthorized"),
                "expected streamed suspense redirect to /unauthorized for banned user"
            )
            assert.equal(bannedHtml.includes("Mark all as read"), false)
        }
    })

    it("enforces strict recipient isolation, query validation, filtering, and single mark-read persistence", async () => {
        /* invalid query and objectid return 400 */
        const invalidQueryRes = await fetch(`${BASE_URL}/api/notifications?filter=bogus`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(invalidQueryRes.status, 400)

        const invalidIdRes = await fetch(`${BASE_URL}/api/notifications/invalid-id/read`, {
            method: "PATCH",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(invalidIdRes.status, 400)

        /* cross-user read mutation returns 404 and leaves readerB notification unread */
        const crossUserPatch = await fetch(`${BASE_URL}/api/notifications/${readerBNotificationId}/read`, {
            method: "PATCH",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(crossUserPatch.status, 404)

        const crossUserPost = await fetch(`${BASE_URL}/api/notifications/${readerBNotificationId}/read`, {
            method: "POST",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(crossUserPost.status, 404)

        const readerBRecord = await Notification.findById(readerBNotificationId).lean()
        assert.equal(readerBRecord.isRead, false)
        assert.equal(readerBRecord.readAt, null)

        /* readerA lists only readerA notifications and sees accurate unread count */
        const initialCountRes = await fetch(`${BASE_URL}/api/notifications/unread-count`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(initialCountRes.status, 200)
        const initialCountBody = await initialCountRes.json()
        assert.equal(initialCountBody.data.unreadCount, 3)

        const listPageRes = await fetch(`${BASE_URL}/api/notifications?page=1&limit=2`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(listPageRes.status, 200)
        const listPageBody = await listPageRes.json()
        assert.equal(listPageBody.data.notifications.length, 2)
        assert.equal(listPageBody.data.totalCount, 3)
        assert.equal(listPageBody.data.totalPages, 2)
        assert.equal(listPageBody.data.unreadCount, 3)

        const allIds = (await listUserNotifications({ userId: readerA._id.toString() }))
            .notifications.map((item) => item.id)
        assert.equal(allIds.includes(readerBNotificationId), false)

        const moderationFilterRes = await fetch(`${BASE_URL}/api/notifications?category=moderation`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(moderationFilterRes.status, 200)
        const moderationBody = await moderationFilterRes.json()
        assert.equal(moderationBody.data.notifications.length, 1)
        assert.equal(moderationBody.data.notifications[0].category, NOTIFICATION_CATEGORIES.MODERATION)

        /* mark first notification read via PATCH and verify idempotency */
        const firstReadRes = await fetch(`${BASE_URL}/api/notifications/${readerANotificationIds[0]}/read`, {
            method: "PATCH",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(firstReadRes.status, 200)
        const firstReadBody = await firstReadRes.json()
        assert.equal(firstReadBody.data.notification.isRead, true)
        assert.ok(firstReadBody.data.notification.readAt)
        assert.equal(firstReadBody.data.unreadCount, 2)

        const repeatReadRes = await fetch(`${BASE_URL}/api/notifications/${readerANotificationIds[0]}/read`, {
            method: "POST",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(repeatReadRes.status, 200)
        const repeatReadBody = await repeatReadRes.json()
        assert.equal(repeatReadBody.data.notification.readAt, firstReadBody.data.notification.readAt)
        assert.equal(repeatReadBody.data.unreadCount, 2)
    })

    it("renders /notifications in EditorialPageView with live shell badges and updates after read-all", async () => {
        /* readerA currently has 2 unread notifications */
        const ssrBeforeRes = await fetch(`${BASE_URL}/notifications`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(ssrBeforeRes.status, 200)
        const htmlBefore = await ssrBeforeRes.text()

        assert.ok(htmlBefore.includes("Notifications"))
        assert.ok(htmlBefore.includes(`Acceptance Saga ${testRunSuffix}`) || htmlBefore.includes(testRunSuffix))
        assert.ok(htmlBefore.includes("href=\"/notifications\""))
        assert.ok(htmlBefore.includes("Mark all as read"))

        /* sidebar, mobile dock, mobile drawer, and top bar bell all expose unread badge */
        const unreadBadgeMatches = htmlBefore.match(/Notifications \(2 unread\)/g) || []
        assert.ok(
            unreadBadgeMatches.length >= 3,
            `expected unread badge across sidebar, dock, and top bar, found ${unreadBadgeMatches.length}`
        )

        /* verify unread count helper matches */
        assert.equal(await getUnreadNotificationCount(readerA._id.toString()), 2)

        /* mark all read via API and verify persistence + shell badge clearing */
        const readAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
            method: "PATCH",
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(readAllRes.status, 200)
        const readAllBody = await readAllRes.json()
        assert.equal(readAllBody.data.modifiedCount, 2)
        assert.equal(readAllBody.data.unreadCount, 0)

        const unreadAfterRes = await fetch(`${BASE_URL}/api/notifications/unread-count`, {
            headers: {
                cookie: cookieA,
            },
        })
        const unreadAfterBody = await unreadAfterRes.json()
        assert.equal(unreadAfterBody.data.unreadCount, 0)

        const unreadFilterRes = await fetch(`${BASE_URL}/api/notifications?filter=unread`, {
            headers: {
                cookie: cookieA,
            },
        })
        const unreadFilterBody = await unreadFilterRes.json()
        assert.equal(unreadFilterBody.data.notifications.length, 0)

        const ssrAfterRes = await fetch(`${BASE_URL}/notifications?filter=unread`, {
            headers: {
                cookie: cookieA,
            },
        })
        assert.equal(ssrAfterRes.status, 200)
        const htmlAfter = await ssrAfterRes.text()

        assert.ok(htmlAfter.includes("You are all caught up"))
        assert.equal(htmlAfter.includes("Notifications (2 unread)"), false)
        assert.equal(htmlAfter.includes("Notifications (1 unread)"), false)

        /* readerB's unread notification remains untouched */
        assert.equal(await getUnreadNotificationCount(readerB._id.toString()), 1)

        /* verify service-level direct helpers match final state */
        const finalServiceMarkAll = await markAllNotificationsAsRead({ userId: readerA._id.toString() })
        assert.equal(finalServiceMarkAll.modifiedCount, 0)
        assert.equal(finalServiceMarkAll.unreadCount, 0)

        const crossUserDirect = await markNotificationAsRead({
            userId: readerA._id.toString(),
            notificationId: readerBNotificationId,
        })
        assert.equal(crossUserDirect, null)

        const cookieBRes = await fetch(`${BASE_URL}/api/notifications/unread-count`, {
            headers: {
                cookie: cookieB,
            },
        })
        const cookieBBody = await cookieBRes.json()
        assert.equal(cookieBBody.data.unreadCount, 1)
    })
})
