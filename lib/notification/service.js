/**
 * notification service — lib/notification/service.js
 *
 * server-only service handling recipient resolution, idempotent batch persistence,
 * inbox listing, unread counts, and recipient-scoped mark-as-read mutations.
 * all notifications are stored and surfaced in-app only with zero email dispatch.
 */

import "server-only"
import mongoose from "mongoose"
import connectToDatabase from "@/lib/db/connect"
import Notification from "@/lib/db/models/notification"
import Follow from "@/lib/db/models/follow"
import User from "@/lib/db/models/user"
import { toDbRoleCodes } from "@/lib/auth/role-mapper"
import { ROLES } from "@/lib/constants/roles"
import {
    CHAPTER_STATUS,
    STORY_STATUS,
} from "@/lib/constants/content"
import {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_QUERY_DEFAULTS,
    NOTIFICATION_TARGET_TYPES,
    NOTIFICATION_TYPES,
} from "@/lib/constants/notifications"

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const MAX_TITLE_LENGTH = 200
const MAX_MESSAGE_LENGTH = 600
const MAX_LINK_LENGTH = 500

const REPORT_STAFF_ROLES = [
    ROLES.EDITOR,
    ROLES.MODERATOR,
    ROLES.ADMIN,
]

const REPORT_DECISION_LABELS = {
    dismiss: "dismissed",
    warn: "warning issued",
    remove: "content removed",
    ban: "author suspended",
}

/**
 * validates and normalizes a candidate mongodb objectid to a lowercase hex string.
 *
 * @param {string|mongoose.Types.ObjectId|null|undefined} candidateId — raw identifier
 * @returns {string|null} valid 24-hex objectid string or null
 */
function normalizeObjectIdString(candidateId) {
    if (!candidateId) {
        return null
    }

    const stringValue = String(candidateId).trim()
    if (!OBJECT_ID_PATTERN.test(stringValue)) {
        return null
    }

    return stringValue
}

/**
 * truncates text cleanly to a maximum character length without throwing on non-strings.
 *
 * @param {unknown} rawValue — input text value
 * @param {number} maxLength — maximum allowed characters
 * @returns {string} trimmed and bounded string
 */
function truncateText(rawValue, maxLength) {
    if (typeof rawValue !== "string") {
        return ""
    }

    const trimmed = rawValue.trim()
    if (trimmed.length <= maxLength) {
        return trimmed
    }

    return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`
}

/**
 * ensures notification destination links are relative in-app paths without open redirects.
 *
 * @param {string} rawLink — candidate destination path
 * @returns {string} validated relative path
 */
function validateRelativeLink(rawLink) {
    const trimmedLink = typeof rawLink === "string" ? rawLink.trim() : ""

    if (!trimmedLink.startsWith("/") || trimmedLink.startsWith("//")) {
        throw new Error("notification link must be a relative in-app path starting with /")
    }

    if (trimmedLink.length > MAX_LINK_LENGTH) {
        throw new Error(`notification link cannot exceed ${MAX_LINK_LENGTH} characters`)
    }

    return trimmedLink
}

/**
 * normalizes optional structured metadata into explicit schema-safe primitive fields.
 *
 * @param {Object|null|undefined} metadata — raw metadata payload
 * @returns {Object} normalized metadata object
 */
function normalizeMetadata(metadata = {}) {
    return {
        storyId: metadata?.storyId ? String(metadata.storyId) : "",
        storyTitle: metadata?.storyTitle ? truncateText(String(metadata.storyTitle), MAX_TITLE_LENGTH) : "",
        chapterNumber: typeof metadata?.chapterNumber === "number" ? metadata.chapterNumber : null,
        blogId: metadata?.blogId ? String(metadata.blogId) : "",
        outcome: metadata?.outcome ? String(metadata.outcome) : "",
        note: metadata?.note
            ? truncateText(String(metadata.note), NOTIFICATION_QUERY_DEFAULTS.MAX_NOTE_PREVIEW_LENGTH)
            : "",
        reportCount: typeof metadata?.reportCount === "number" ? metadata.reportCount : null,
        contentType: metadata?.contentType ? String(metadata.contentType) : "",
    }
}

/**
 * determines whether a bulk write error consists strictly of mongodb duplicate key races.
 *
 * @param {unknown} error — caught bulkwrite error
 * @returns {boolean} true when every write error is code 11000
 */
function isDuplicateKeyOnlyBulkError(error) {
    if (!error || typeof error !== "object") {
        return false
    }

    if (Array.isArray(error.writeErrors) && error.writeErrors.length > 0) {
        return error.writeErrors.every(
            (writeError) => writeError?.code === 11000 || writeError?.err?.code === 11000
        )
    }

    return error.code === 11000
}

/**
 * converts a lean notification document into a client-safe plain json object.
 *
 * @param {Object} notificationDoc — lean mongodb notification record
 * @returns {Object} serialized notification item
 */
function serializeNotification(notificationDoc) {
    return {
        id: notificationDoc._id.toString(),
        type: notificationDoc.type,
        category: notificationDoc.category,
        title: notificationDoc.title,
        message: notificationDoc.message,
        link: notificationDoc.link,
        targetType: notificationDoc.targetType,
        targetId: notificationDoc.targetId.toString(),
        metadata: normalizeMetadata(notificationDoc.metadata),
        isRead: Boolean(notificationDoc.isRead),
        readAt: notificationDoc.readAt ? new Date(notificationDoc.readAt).toISOString() : null,
        createdAt: notificationDoc.createdAt ? new Date(notificationDoc.createdAt).toISOString() : null,
    }
}

/**
 * persists in-app notifications for a deduplicated list of recipients in fixed-size batches.
 * uses upsert + $setOnInsert with dedupekey when supplied so retries remain idempotent.
 *
 * @param {Object} params — notification payload and target recipients
 * @param {Array<string|mongoose.Types.ObjectId>} params.recipients — recipient user ids
 * @param {string|mongoose.Types.ObjectId|null} [params.actorId=null] — triggering actor user id
 * @param {string} params.type — notification type enum value
 * @param {string} params.category — notification category enum value
 * @param {string} params.title — alert heading
 * @param {string} params.message — alert summary message
 * @param {string} params.link — relative in-app destination url
 * @param {string} params.targetType — domain target type enum value
 * @param {string|mongoose.Types.ObjectId} params.targetId — domain target document id
 * @param {Object} [params.metadata={}] — optional structured metadata
 * @param {Function|null} [params.buildDedupeKey=null] — callback receiving recipientId string
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<{ insertedCount: number }>} total newly inserted notification count
 */
export async function createNotificationsForRecipients({
    recipients = [],
    actorId = null,
    type,
    category,
    title,
    message,
    link,
    targetType,
    targetId,
    metadata = {},
    buildDedupeKey = null,
    dbSession = null,
}) {
    const uniqueRecipients = Array.from(
        new Set(
            (Array.isArray(recipients) ? recipients : [])
                .map((candidate) => normalizeObjectIdString(candidate))
                .filter(Boolean)
        )
    )

    if (uniqueRecipients.length === 0) {
        return { insertedCount: 0 }
    }

    const normalizedTargetId = normalizeObjectIdString(targetId)
    if (!normalizedTargetId) {
        throw new Error("notification targetId must be a valid objectid")
    }

    const normalizedActorId = normalizeObjectIdString(actorId)
    const validatedLink = validateRelativeLink(link)
    const boundedTitle = truncateText(title, MAX_TITLE_LENGTH)
    const boundedMessage = truncateText(message, MAX_MESSAGE_LENGTH)
    const normalizedMetadata = normalizeMetadata(metadata)

    if (!boundedTitle || !boundedMessage) {
        throw new Error("notification title and message are required")
    }

    await connectToDatabase()

    const batchSize = NOTIFICATION_QUERY_DEFAULTS.MAX_RECIPIENTS_BATCH
    const hasDedupeBuilder = typeof buildDedupeKey === "function"
    let insertedCount = 0

    for (let offset = 0; offset < uniqueRecipients.length; offset += batchSize) {
        const recipientChunk = uniqueRecipients.slice(offset, offset + batchSize)

        if (hasDedupeBuilder) {
            const bulkOperations = recipientChunk.map((recipientId) => {
                const dedupeKey = String(buildDedupeKey(recipientId)).trim()
                const documentPayload = {
                    recipient: new mongoose.Types.ObjectId(recipientId),
                    actor: normalizedActorId ? new mongoose.Types.ObjectId(normalizedActorId) : null,
                    type,
                    category,
                    title: boundedTitle,
                    message: boundedMessage,
                    link: validatedLink,
                    targetType,
                    targetId: new mongoose.Types.ObjectId(normalizedTargetId),
                    metadata: normalizedMetadata,
                    dedupeKey,
                    isRead: false,
                    readAt: null,
                }

                return {
                    updateOne: {
                        filter: { dedupeKey },
                        update: { $setOnInsert: documentPayload },
                        upsert: true,
                    },
                }
            })

            const bulkOptions = dbSession
                ? {
                      ordered: false,
                      session: dbSession,
                  }
                : { ordered: false }

            try {
                const bulkResult = await Notification.bulkWrite(bulkOperations, bulkOptions)
                insertedCount += Number(bulkResult?.upsertedCount || 0)
            } catch (bulkError) {
                if (isDuplicateKeyOnlyBulkError(bulkError)) {
                    const partialUpserts = bulkError?.result?.upsertedCount ?? bulkError?.result?.nUpserted ?? 0
                    insertedCount += Number(partialUpserts)
                } else {
                    throw bulkError
                }
            }
        } else {
            const chunkDocuments = recipientChunk.map((recipientId) => ({
                recipient: new mongoose.Types.ObjectId(recipientId),
                actor: normalizedActorId ? new mongoose.Types.ObjectId(normalizedActorId) : null,
                type,
                category,
                title: boundedTitle,
                message: boundedMessage,
                link: validatedLink,
                targetType,
                targetId: new mongoose.Types.ObjectId(normalizedTargetId),
                metadata: normalizedMetadata,
                isRead: false,
                readAt: null,
            }))

            const insertOptions = dbSession ? { session: dbSession } : {}
            const insertedDocs = await Notification.insertMany(chunkDocuments, insertOptions)
            insertedCount += Array.isArray(insertedDocs) ? insertedDocs.length : 0
        }
    }

    return { insertedCount }
}

/**
 * notifies all active non-banned followers of an author when a chapter becomes published
 * on an already-published story. permanently deduplicated per recipient and chapter id.
 *
 * @param {Object} params — story and chapter context
 * @param {Object} params.story — parent story document
 * @param {Object} params.chapter — published chapter document
 * @param {string|mongoose.Types.ObjectId|null} [params.actorId=null] — publishing user id
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<{ insertedCount: number }>} created notification count
 */
export async function notifyFollowersOfPublishedChapter({
    story,
    chapter,
    actorId = null,
    dbSession = null,
}) {
    if (
        !story ||
        !chapter ||
        story.status !== STORY_STATUS.PUBLISHED ||
        chapter.status !== CHAPTER_STATUS.PUBLISHED
    ) {
        return { insertedCount: 0 }
    }

    const authorId = normalizeObjectIdString(story.author)
    const storyId = normalizeObjectIdString(story._id)
    const chapterId = normalizeObjectIdString(chapter._id)

    if (!authorId || !storyId || !chapterId || !story.slug) {
        return { insertedCount: 0 }
    }

    await connectToDatabase()

    const txOptions = dbSession ? { session: dbSession } : {}

    const followRecords = await Follow.find(
        { following: authorId },
        "follower",
        txOptions
    ).lean()

    const candidateFollowerIds = Array.from(
        new Set(
            followRecords
                .map((record) => normalizeObjectIdString(record.follower))
                .filter((followerId) => followerId && followerId !== authorId)
        )
    )

    if (candidateFollowerIds.length === 0) {
        return { insertedCount: 0 }
    }

    const [
        activeFollowers,
        authorDoc,
    ] = await Promise.all([
        User.find(
            {
                _id: { $in: candidateFollowerIds },
                isBanned: false,
            },
            "_id",
            txOptions
        ).lean(),
        User.findById(authorId, "name", txOptions).lean(),
    ])

    const activeRecipientIds = activeFollowers.map((userDoc) => userDoc._id.toString())
    if (activeRecipientIds.length === 0) {
        return { insertedCount: 0 }
    }

    const authorName = authorDoc?.name || "An author"
    const chapterTitle = chapter.title || `Chapter ${chapter.chapterNumber}`

    return createNotificationsForRecipients({
        recipients: activeRecipientIds,
        actorId: actorId || authorId,
        type: NOTIFICATION_TYPES.CHAPTER_PUBLISHED,
        category: NOTIFICATION_CATEGORIES.STORY,
        title: "New chapter published",
        message: `${authorName} published Chapter ${chapter.chapterNumber}: "${chapterTitle}" in ${story.title}`,
        link: `/story/${story.slug}/chapter/${chapter.chapterNumber}`,
        targetType: NOTIFICATION_TARGET_TYPES.CHAPTER,
        targetId: chapterId,
        metadata: {
            storyId,
            storyTitle: story.title,
            chapterNumber: chapter.chapterNumber,
            contentType: "story",
        },
        buildDedupeKey: (recipientId) => `chapter_published:${recipientId}:${chapterId}`,
        dbSession,
    })
}

/**
 * notifies a blog author of a moderation outcome (approved, rejected, or revision requested).
 *
 * @param {Object} params — moderation event details
 * @param {Object} params.blog — moderated blog document
 * @param {"approved"|"rejected"|"needs_revision"} params.outcome — moderation decision
 * @param {string} [params.note=""] — rejection reason or revision feedback note
 * @param {string|mongoose.Types.ObjectId|null} [params.actorId=null] — moderating staff user id
 * @param {string} params.eventId — unique per-action idempotency identifier
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<{ insertedCount: number }>} created notification count
 */
export async function notifyAuthorOfBlogModeration({
    blog,
    outcome,
    note = "",
    actorId = null,
    eventId,
    dbSession = null,
}) {
    const blogId = normalizeObjectIdString(blog?._id)
    const authorId = normalizeObjectIdString(blog?.author)

    if (!blogId || !authorId) {
        return { insertedCount: 0 }
    }

    const trimmedNote = typeof note === "string" ? note.trim() : ""
    const notePreview = truncateText(trimmedNote, NOTIFICATION_QUERY_DEFAULTS.MAX_NOTE_PREVIEW_LENGTH)

    let type = ""
    let title = ""
    let message = ""
    let link = ""

    if (outcome === "approved") {
        type = NOTIFICATION_TYPES.BLOG_APPROVED
        title = "Article approved and published"
        message = `Your article "${blog.title}" has been approved and published live.`
        link = `/blog/${blog.slug}`
    } else if (outcome === "needs_revision") {
        type = NOTIFICATION_TYPES.BLOG_REVISION_REQUESTED
        title = "Revisions requested on your article"
        message = notePreview
            ? `Revisions requested on "${blog.title}": ${notePreview}`
            : `Revisions were requested on your article "${blog.title}".`
        link = `/write/${blogId}`
    } else if (outcome === "rejected") {
        type = NOTIFICATION_TYPES.BLOG_REJECTED
        title = "Article submission rejected"
        message = notePreview
            ? `Your article "${blog.title}" was rejected: ${notePreview}`
            : `Your article "${blog.title}" was rejected by moderation.`
        link = `/write/${blogId}`
    } else {
        throw new Error(`unsupported blog moderation outcome: ${outcome}`)
    }

    return createNotificationsForRecipients({
        recipients: [authorId],
        actorId,
        type,
        category: NOTIFICATION_CATEGORIES.MODERATION,
        title,
        message,
        link,
        targetType: NOTIFICATION_TARGET_TYPES.BLOG,
        targetId: blogId,
        metadata: {
            blogId,
            outcome,
            note: trimmedNote,
            contentType: "blog",
        },
        buildDedupeKey: () => `blog_moderation:${blogId}:${outcome}:${eventId}`,
        dbSession,
    })
}

/**
 * resolves active non-banned report-review staff user ids (editors, moderators, admins)
 * by translating logical role keys to opaque database role codes and checking unexpired
 * temporary role grants.
 *
 * @param {Object} [params={}] — exclusion and transaction options
 * @param {Array<string|mongoose.Types.ObjectId|null|undefined>} [params.excludeUserIds=[]] — user ids to exclude
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<string[]>} unique active staff user id strings
 */
export async function resolveReportStaffRecipientIds({
    excludeUserIds = [],
    dbSession = null,
} = {}) {
    await connectToDatabase()

    const staffCodes = toDbRoleCodes(REPORT_STAFF_ROLES)
    const now = new Date()
    const txOptions = dbSession ? { session: dbSession } : {}

    const excludeSet = new Set(
        (Array.isArray(excludeUserIds) ? excludeUserIds : [])
            .map((candidate) => normalizeObjectIdString(candidate))
            .filter(Boolean)
    )

    const staffUsers = await User.find(
        {
            isBanned: false,
            $or: [
                { roles: { $in: staffCodes } },
                {
                    temporaryRoles: {
                        $elemMatch: {
                            code: { $in: staffCodes },
                            expiresAt: { $gt: now },
                        },
                    },
                },
            ],
        },
        "_id",
        txOptions
    ).lean()

    return Array.from(
        new Set(
            staffUsers
                .map((userDoc) => userDoc._id.toString())
                .filter((staffId) => !excludeSet.has(staffId))
        )
    )
}

/**
 * notifies active review staff when reported content crosses the auto-flag threshold.
 *
 * @param {Object} params — escalation event details
 * @param {"blog"|"story"} params.targetType — reported content category
 * @param {string|mongoose.Types.ObjectId} params.targetId — reported document id
 * @param {string} params.targetTitle — reported content title
 * @param {string|mongoose.Types.ObjectId|null} [params.targetAuthorId=null] — content author id
 * @param {number} params.reportCount — current open unique report count
 * @param {string|mongoose.Types.ObjectId|null} [params.actorId=null] — reporting user id
 * @param {string} params.escalationKey — unique escalation event key
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<{ insertedCount: number }>} created notification count
 */
export async function notifyReportEscalated({
    targetType,
    targetId,
    targetTitle,
    targetAuthorId = null,
    reportCount,
    actorId = null,
    escalationKey,
    dbSession = null,
}) {
    const normalizedTargetId = normalizeObjectIdString(targetId)
    if (!normalizedTargetId) {
        return { insertedCount: 0 }
    }

    const staffRecipientIds = await resolveReportStaffRecipientIds({
        excludeUserIds: [
            targetAuthorId,
            actorId,
        ],
        dbSession,
    })

    if (staffRecipientIds.length === 0) {
        return { insertedCount: 0 }
    }

    const contentLabel = targetType === "blog" ? "Blog" : "Story"
    const metadataPayload = {
        contentType: targetType,
        outcome: "escalated",
        reportCount,
        ...(targetType === "blog"
            ? { blogId: normalizedTargetId }
            : {
                  storyId: normalizedTargetId,
                  storyTitle: targetTitle,
              }),
    }

    return createNotificationsForRecipients({
        recipients: staffRecipientIds,
        actorId,
        type: NOTIFICATION_TYPES.REPORT_ESCALATED,
        category: NOTIFICATION_CATEGORIES.REPORT,
        title: "Content auto-flagged for priority review",
        message: `${contentLabel} "${targetTitle}" reached ${reportCount} unique reports and requires review.`,
        link: `/admin/reports/${targetType}/${normalizedTargetId}`,
        targetType: NOTIFICATION_TARGET_TYPES.REPORT,
        targetId: normalizedTargetId,
        metadata: metadataPayload,
        buildDedupeKey: (recipientId) =>
            `report_escalated:${recipientId}:${targetType}:${normalizedTargetId}:${escalationKey}`,
        dbSession,
    })
}

/**
 * notifies the content author (on enforcement or cleared review flag) and fellow review staff
 * when a report queue item is resolved.
 *
 * @param {Object} params — report resolution details
 * @param {"blog"|"story"} params.targetType — reported content category
 * @param {string|mongoose.Types.ObjectId} params.targetId — reported document id
 * @param {string} [params.targetSlug=""] — reported content slug for public links
 * @param {string} params.targetTitle — reported content title
 * @param {string|mongoose.Types.ObjectId|null} [params.targetAuthorId=null] — content author id
 * @param {"dismiss"|"warn"|"remove"|"ban"} params.decision — moderation decision applied
 * @param {string} [params.note=""] — staff resolution note
 * @param {boolean} [params.wasFlagged=false] — whether content was flagged before resolution
 * @param {string|mongoose.Types.ObjectId|null} [params.actorId=null] — resolving staff user id
 * @param {string} params.eventId — unique per-action idempotency identifier
 * @param {Object|null} [params.dbSession=null] — optional mongoose transaction session
 * @returns {Promise<{ insertedCount: number }>} total created notifications across author and staff
 */
export async function notifyReportResolved({
    targetType,
    targetId,
    targetSlug = "",
    targetTitle,
    targetAuthorId = null,
    decision,
    note = "",
    wasFlagged = false,
    actorId = null,
    eventId,
    dbSession = null,
}) {
    const normalizedTargetId = normalizeObjectIdString(targetId)
    if (!normalizedTargetId) {
        return { insertedCount: 0 }
    }

    const normalizedAuthorId = normalizeObjectIdString(targetAuthorId)
    const trimmedNote = typeof note === "string" ? note.trim() : ""
    const notePreview = truncateText(trimmedNote, NOTIFICATION_QUERY_DEFAULTS.MAX_NOTE_PREVIEW_LENGTH)
    const contentLabel = targetType === "blog" ? "blog article" : "story"
    const contentLink = targetSlug
        ? targetType === "blog"
            ? `/blog/${targetSlug}`
            : `/story/${targetSlug}`
        : targetType === "blog"
          ? "/write/my-blogs"
          : "/write/my-stories"
    const myContentLink = targetType === "blog" ? "/write/my-blogs" : "/write/my-stories"

    const baseMetadata = {
        contentType: targetType,
        outcome: decision,
        note: trimmedNote,
        ...(targetType === "blog"
            ? { blogId: normalizedTargetId }
            : {
                  storyId: normalizedTargetId,
                  storyTitle: targetTitle,
              }),
    }

    let insertedCount = 0

    const shouldNotifyAuthor =
        Boolean(normalizedAuthorId) &&
        (decision === "warn" ||
            decision === "remove" ||
            decision === "ban" ||
            (decision === "dismiss" && wasFlagged === true))

    if (shouldNotifyAuthor) {
        let authorTitle = ""
        let authorMessage = ""
        let authorLink = contentLink

        if (decision === "warn") {
            authorTitle = "Moderation warning issued"
            authorLink = contentLink
            authorMessage = notePreview
                ? `A moderation warning was issued regarding your ${contentLabel} "${targetTitle}": ${notePreview}`
                : `A moderation warning was issued regarding your ${contentLabel} "${targetTitle}".`
        } else if (decision === "remove") {
            authorTitle = "Content removed by moderation"
            authorLink = myContentLink
            authorMessage = notePreview
                ? `Your ${contentLabel} "${targetTitle}" was removed by moderation: ${notePreview}`
                : `Your ${contentLabel} "${targetTitle}" was removed by moderation.`
        } else if (decision === "ban") {
            authorTitle = "Account suspended by moderation"
            authorLink = "/settings"
            authorMessage = notePreview
                ? `Your account has been suspended by moderation: ${notePreview}`
                : "Your account has been suspended by moderation."
        } else {
            authorTitle = "Content review flag cleared"
            authorLink = contentLink
            authorMessage = notePreview
                ? `The review flag on your ${contentLabel} "${targetTitle}" was cleared: ${notePreview}`
                : `The review flag on your ${contentLabel} "${targetTitle}" was cleared.`
        }

        const authorResult = await createNotificationsForRecipients({
            recipients: [normalizedAuthorId],
            actorId,
            type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            category: NOTIFICATION_CATEGORIES.REPORT,
            title: authorTitle,
            message: authorMessage,
            link: authorLink,
            targetType: NOTIFICATION_TARGET_TYPES.REPORT,
            targetId: normalizedTargetId,
            metadata: baseMetadata,
            buildDedupeKey: () =>
                `report_resolved_author:${normalizedAuthorId}:${targetType}:${normalizedTargetId}:${decision}:${eventId}`,
            dbSession,
        })

        insertedCount += authorResult.insertedCount
    }

    const staffRecipientIds = await resolveReportStaffRecipientIds({
        excludeUserIds: [
            normalizedAuthorId,
            actorId,
        ],
        dbSession,
    })

    if (staffRecipientIds.length > 0) {
        const decisionLabel = REPORT_DECISION_LABELS[decision] || decision
        const staffMessage = notePreview
            ? `Reports on ${contentLabel} "${targetTitle}" were resolved (${decisionLabel}): ${notePreview}`
            : `Reports on ${contentLabel} "${targetTitle}" were resolved (${decisionLabel}).`

        const staffResult = await createNotificationsForRecipients({
            recipients: staffRecipientIds,
            actorId,
            type: NOTIFICATION_TYPES.REPORT_RESOLVED,
            category: NOTIFICATION_CATEGORIES.REPORT,
            title: "Report resolved",
            message: staffMessage,
            link: `/admin/reports/${targetType}/${normalizedTargetId}`,
            targetType: NOTIFICATION_TARGET_TYPES.REPORT,
            targetId: normalizedTargetId,
            metadata: baseMetadata,
            buildDedupeKey: (recipientId) =>
                `report_resolved_staff:${recipientId}:${targetType}:${normalizedTargetId}:${decision}:${eventId}`,
            dbSession,
        })

        insertedCount += staffResult.insertedCount
    }

    return { insertedCount }
}

/**
 * counts unread in-app notifications belonging strictly to a single recipient.
 *
 * @param {string|mongoose.Types.ObjectId} userId — authenticated user id
 * @returns {Promise<number>} unread notification count
 */
export async function getUnreadNotificationCount(userId) {
    const normalizedUserId = normalizeObjectIdString(userId)
    if (!normalizedUserId) {
        return 0
    }

    await connectToDatabase()

    return Notification.countDocuments({
        recipient: normalizedUserId,
        isRead: false,
    })
}

/**
 * lists paginated notifications strictly scoped to the authenticated recipient.
 *
 * @param {Object} params — query and pagination parameters
 * @param {string|mongoose.Types.ObjectId} params.userId — authenticated recipient user id
 * @param {"all"|"unread"} [params.filter="all"] — read-state filter
 * @param {"all"|"story"|"moderation"|"report"} [params.category="all"] — category filter
 * @param {number} [params.page=1] — 1-based page number
 * @param {number} [params.limit=20] — items per page (capped at 50)
 * @returns {Promise<{ notifications: Object[], totalCount: number, unreadCount: number, page: number, totalPages: number, limit: number }>} paginated inbox payload
 */
export async function listUserNotifications({
    userId,
    filter = "all",
    category = "all",
    page = NOTIFICATION_QUERY_DEFAULTS.DEFAULT_PAGE,
    limit = NOTIFICATION_QUERY_DEFAULTS.DEFAULT_LIMIT,
}) {
    const normalizedUserId = normalizeObjectIdString(userId)
    const safePage = Math.max(1, Number(page) || NOTIFICATION_QUERY_DEFAULTS.DEFAULT_PAGE)
    const safeLimit = Math.min(
        NOTIFICATION_QUERY_DEFAULTS.MAX_LIMIT,
        Math.max(1, Number(limit) || NOTIFICATION_QUERY_DEFAULTS.DEFAULT_LIMIT)
    )

    if (!normalizedUserId) {
        return {
            notifications: [],
            totalCount: 0,
            unreadCount: 0,
            page: safePage,
            totalPages: 1,
            limit: safeLimit,
        }
    }

    await connectToDatabase()

    const query = { recipient: normalizedUserId }

    if (filter === "unread") {
        query.isRead = false
    }

    if (category && category !== "all") {
        query.category = category
    }

    const skip = (safePage - 1) * safeLimit

    const [
        rawNotifications,
        totalCount,
        unreadCount,
    ] = await Promise.all([
        Notification.find(query)
            .sort({
                createdAt: -1,
                _id: -1,
            })
            .skip(skip)
            .limit(safeLimit)
            .lean(),
        Notification.countDocuments(query),
        Notification.countDocuments({
            recipient: normalizedUserId,
            isRead: false,
        }),
    ])

    const totalPages = totalCount > 0 ? Math.ceil(totalCount / safeLimit) : 1

    return {
        notifications: rawNotifications.map(serializeNotification),
        totalCount,
        unreadCount,
        page: safePage,
        totalPages,
        limit: safeLimit,
    }
}

/**
 * marks a single notification as read only when owned by the authenticated recipient.
 * idempotent when already read; returns null if missing or owned by another user.
 *
 * @param {Object} params — mutation identifiers
 * @param {string|mongoose.Types.ObjectId} params.userId — authenticated recipient user id
 * @param {string|mongoose.Types.ObjectId} params.notificationId — target notification id
 * @returns {Promise<{ notification: Object, unreadCount: number }|null>} updated notification and unread count or null
 */
export async function markNotificationAsRead({
    userId,
    notificationId,
}) {
    const normalizedUserId = normalizeObjectIdString(userId)
    const normalizedNotificationId = normalizeObjectIdString(notificationId)

    if (!normalizedUserId || !normalizedNotificationId) {
        return null
    }

    await connectToDatabase()

    const updatedDoc = await Notification.findOneAndUpdate(
        {
            _id: normalizedNotificationId,
            recipient: normalizedUserId,
            isRead: false,
        },
        {
            $set: {
                isRead: true,
                readAt: new Date(),
            },
        },
        { returnDocument: "after" }
    ).lean()

    let targetDoc = updatedDoc
    if (!targetDoc) {
        targetDoc = await Notification.findOne({
            _id: normalizedNotificationId,
            recipient: normalizedUserId,
        }).lean()
    }

    if (!targetDoc) {
        return null
    }

    const unreadCount = await getUnreadNotificationCount(normalizedUserId)

    return {
        notification: serializeNotification(targetDoc),
        unreadCount,
    }
}

/**
 * marks all unread notifications belonging to the authenticated recipient as read.
 *
 * @param {Object} params — mutation identifiers
 * @param {string|mongoose.Types.ObjectId} params.userId — authenticated recipient user id
 * @returns {Promise<{ modifiedCount: number, unreadCount: number }>} update summary
 */
export async function markAllNotificationsAsRead({ userId }) {
    const normalizedUserId = normalizeObjectIdString(userId)
    if (!normalizedUserId) {
        return {
            modifiedCount: 0,
            unreadCount: 0,
        }
    }

    await connectToDatabase()

    const updateResult = await Notification.updateMany(
        {
            recipient: normalizedUserId,
            isRead: false,
        },
        {
            $set: {
                isRead: true,
                readAt: new Date(),
            },
        }
    )

    return {
        modifiedCount: Number(updateResult?.modifiedCount || 0),
        unreadCount: 0,
    }
}
