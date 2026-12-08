/**
 * notification schema definition — lib/db/models/notification.js
 *
 * persists in-app alerts for new chapters, blog moderation outcomes, and report events.
 * enforces recipient-scoped indexing and sparse unique deduplication keys.
 */

import mongoose from "mongoose"
import {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_TARGET_TYPES,
    NOTIFICATION_TYPES,
} from "@/lib/constants/notifications"

const notificationSchema = new mongoose.Schema(
    {
        /* user who receives and owns this notification */
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* optional user who triggered the event */
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        /* specific notification event identifier */
        type: {
            type: String,
            enum: Object.values(NOTIFICATION_TYPES),
            required: true,
        },
        /* inbox filter category */
        category: {
            type: String,
            enum: Object.values(NOTIFICATION_CATEGORIES),
            required: true,
        },
        /* concise alert heading */
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: [200, "notification title cannot exceed 200 characters"],
        },
        /* readable notification summary copy */
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: [600, "notification message cannot exceed 600 characters"],
        },
        /* relative in-app destination path */
        link: {
            type: String,
            required: true,
            trim: true,
            maxlength: [500, "notification link cannot exceed 500 characters"],
            validate: {
                validator: (value) => typeof value === "string" && value.startsWith("/") && !value.startsWith("//"),
                message: "notification link must be a relative path starting with /",
            },
        },
        /* domain target type for contextual rendering */
        targetType: {
            type: String,
            enum: Object.values(NOTIFICATION_TARGET_TYPES),
            required: true,
        },
        /* referenced domain document id */
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
        },
        /* optional structured context payload */
        metadata: {
            storyId: {
                type: String,
                default: "",
            },
            storyTitle: {
                type: String,
                default: "",
            },
            chapterNumber: {
                type: Number,
                default: null,
            },
            blogId: {
                type: String,
                default: "",
            },
            outcome: {
                type: String,
                default: "",
            },
            note: {
                type: String,
                default: "",
            },
            reportCount: {
                type: Number,
                default: null,
            },
            contentType: {
                type: String,
                default: "",
            },
        },
        /* optional idempotency key; undefined when omitted for sparse unique indexing */
        dedupeKey: {
            type: String,
            default: undefined,
        },
        /* read tracking flags */
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* primary recipient inbox listing sorted newest first */
notificationSchema.index({
    recipient: 1,
    createdAt: -1,
})

/* fast unread count and unread filter queries per recipient */
notificationSchema.index({
    recipient: 1,
    isRead: 1,
    createdAt: -1,
})

/* fast category-filtered inbox queries per recipient */
notificationSchema.index({
    recipient: 1,
    category: 1,
    createdAt: -1,
})

/* sparse unique index preventing duplicate alerts across retries */
notificationSchema.index(
    { dedupeKey: 1 },
    {
        unique: true,
        sparse: true,
    }
)

const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema)

export default Notification
