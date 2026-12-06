/**
 * threaded comment query helpers — lib/comment/queries.js
 *
 * loads and builds nested comment trees for blogs and stories while
 * sanitizing hidden/deleted bodies and surfacing moderation queues.
 */

import "server-only"
import connectToDatabase from "@/lib/db/connect"
import Comment from "@/lib/db/models/comment"
import "@/lib/db/models/user"
import "@/lib/db/models/blog"
import "@/lib/db/models/story"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { ROLE_LABELS } from "@/lib/constants/roles"

/**
 * determines whether a serialized comment branch contains any visible descendant replies.
 *
 * @param {Object} node — nested comment node
 * @returns {boolean} true if node or any nested reply is visible
 */
function hasActiveBranchContent(node) {
    if (node.status === "visible") {
        return true
    }

    return node.replies.some((child) => hasActiveBranchContent(child))
}

/**
 * recursively prunes completely removed/hidden leaf nodes that have zero visible replies.
 *
 * @param {Array<Object>} nodes — sibling comment nodes
 * @returns {Array<Object>} pruned comment array
 */
function pruneDeadCommentBranches(nodes) {
    return nodes
        .map((node) => ({
            ...node,
            replies: pruneDeadCommentBranches(node.replies),
        }))
        .filter((node) => hasActiveBranchContent(node))
}

/**
 * fetches and constructs threaded comment tree for a published blog or story.
 *
 * @param {Object} params — target parameters
 * @param {"blog"|"story"} params.targetType — target content type
 * @param {string} params.targetId — target document id
 * @param {string|null} params.contentAuthorId — author id of parent blog/story
 * @param {string|null} [params.viewerId=null] — signed-in user id if available
 * @returns {Promise<{ totalVisibleCount: number, threads: Array<Object> }>} threaded discussion tree
 */
export async function getThreadedCommentsForTarget({
    targetType,
    targetId,
    contentAuthorId,
    viewerId = null,
}) {
    await connectToDatabase()

    const commentDocs = await Comment.find({
        targetType,
        targetId,
    })
        .populate("author", "name username avatar roles temporaryRoles")
        .sort({ createdAt: 1 })
        .lean()

    const nodeMap = new Map()
    const rootNodes = []
    let totalVisibleCount = 0

    for (const doc of commentDocs) {
        const commentId = doc._id.toString()
        const authorDoc = doc.author
        const authorId = authorDoc?._id?.toString() || ""
        const roleInfo = authorDoc ? serializeUserRoles(authorDoc) : { primaryRole: "reader" }

        const isVisible = doc.status === "visible"
        if (isVisible) {
            totalVisibleCount += 1
        }

        const hasViewerFlagged = Boolean(
            viewerId
            && Array.isArray(doc.flaggedBy)
            && doc.flaggedBy.some((uid) => uid.toString() === viewerId)
        )

        const serialized = {
            id: commentId,
            parentCommentId: doc.parentComment ? doc.parentComment.toString() : null,
            depth: Number(doc.depth || 0),
            status: doc.status || "visible",
            content: isVisible ? doc.content : "",
            isEdited: Boolean(doc.isEdited),
            editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
            createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
            flagCount: Number(doc.flagCount || 0),
            hasViewerFlagged,
            isContentAuthor: Boolean(contentAuthorId && authorId === contentAuthorId),
            isOwner: Boolean(viewerId && authorId === viewerId),
            author: {
                id: authorId,
                name: authorDoc?.name || "Member",
                username: authorDoc?.username || "",
                avatar: authorDoc?.avatar || "",
                roleLabel: ROLE_LABELS[roleInfo.primaryRole] || roleInfo.primaryRole,
            },
            replies: [],
        }

        nodeMap.set(commentId, serialized)
    }

    /* link replies under parent comments in chronological order */
    for (const node of nodeMap.values()) {
        if (node.parentCommentId && nodeMap.has(node.parentCommentId)) {
            nodeMap.get(node.parentCommentId).replies.push(node)
        } else {
            rootNodes.push(node)
        }
    }

    /* display newest root threads first while keeping nested replies chronological */
    const orderedThreads = pruneDeadCommentBranches(rootNodes).reverse()

    return {
        totalVisibleCount,
        threads: orderedThreads,
    }
}

/**
 * fetches flagged, hidden, or recent comments for moderator review inside /admin/comments.
 *
 * @param {string} [filter="flagged"] — queue tab ("flagged"|"hidden"|"recent")
 * @returns {Promise<{ summary: Object, comments: Array<Object> }>} moderation queue payload
 */
export async function getAdminCommentsQueue(filter = "flagged") {
    await connectToDatabase()

    const query = {}
    if (filter === "flagged") {
        query.status = "visible"
        query.flagCount = { $gt: 0 }
    } else if (filter === "hidden") {
        query.status = "hidden"
    } else {
        query.status = {
            $in: [
                "visible",
                "hidden",
            ],
        }
    }

    const [
        flaggedCount,
        hiddenCount,
        totalVisibleCount,
        comments,
    ] = await Promise.all([
        Comment.countDocuments({
            status: "visible",
            flagCount: { $gt: 0 },
        }),
        Comment.countDocuments({ status: "hidden" }),
        Comment.countDocuments({ status: "visible" }),
        Comment.find(query)
            .populate("author", "name username email")
            .populate("targetId", "title slug")
            .sort(
                filter === "flagged"
                    ? { flagCount: -1, createdAt: -1 }
                    : { createdAt: -1 }
            )
            .limit(50)
            .lean(),
    ])

    const items = comments.map((doc) => ({
        id: doc._id.toString(),
        targetType: doc.targetType,
        targetId: doc.targetId?._id?.toString() || "",
        targetTitle: doc.targetId?.title || "Unavailable Content",
        targetSlug: doc.targetId?.slug || "",
        authorName: doc.author?.name || "Member",
        authorUsername: doc.author?.username || "",
        authorEmail: doc.author?.email || "",
        content: doc.content,
        status: doc.status,
        flagCount: Number(doc.flagCount || 0),
        moderationNote: doc.moderationNote || "",
        depth: Number(doc.depth || 0),
        createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
    }))

    return {
        summary: {
            flaggedCount,
            hiddenCount,
            totalVisibleCount,
        },
        comments: items,
    }
}
