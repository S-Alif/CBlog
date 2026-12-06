/**
 * comment schema definition — lib/db/models/comment.js
 *
 * supports threaded reader discussions on published blogs and stories
 * with bounded nesting depth, soft-deletion preservation, and user flagging.
 */

import mongoose from "mongoose"

const commentSchema = new mongoose.Schema(
    {
        /* content category this thread belongs to */
        targetType: {
            type: String,
            enum: [
                "blog",
                "story",
            ],
            required: true,
        },
        /* dynamic target model name for refPath population */
        targetModel: {
            type: String,
            enum: [
                "Blog",
                "Story",
            ],
            required: true,
        },
        /* referenced blog or story document id */
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            refPath: "targetModel",
            required: true,
        },
        /* user who posted this comment */
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* immediate parent comment id for threaded replies (null for top-level) */
        parentComment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Comment",
            default: null,
        },
        /* top-level thread root id */
        rootComment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Comment",
            default: null,
        },
        /* visual nesting depth capped at 3 levels */
        depth: {
            type: Number,
            default: 0,
            min: 0,
            max: 3,
        },
        /* plain-text comment body */
        content: {
            type: String,
            required: [true, "comment text is required"],
            trim: true,
            minlength: [2, "comment must be at least 2 characters"],
            maxlength: [2000, "comment cannot exceed 2000 characters"],
        },
        /* visibility and moderation lifecycle status */
        status: {
            type: String,
            enum: [
                "visible",
                "hidden",
                "deleted",
            ],
            default: "visible",
        },
        isEdited: {
            type: Boolean,
            default: false,
        },
        editedAt: {
            type: Date,
            default: null,
        },
        /* users who flagged this comment for moderator attention */
        flaggedBy: {
            type: [mongoose.Schema.Types.ObjectId],
            default: [],
        },
        flagCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        moderationNote: {
            type: String,
            default: "",
            trim: true,
        },
        moderatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        moderatedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* chronological thread lookup per article or story */
commentSchema.index({
    targetType: 1,
    targetId: 1,
    createdAt: 1,
})

/* fast reply lookups */
commentSchema.index({ parentComment: 1 })

/* moderator flagged comments triage index */
commentSchema.index({
    status: 1,
    flagCount: -1,
    createdAt: -1,
})

const Comment = mongoose.models.Comment || mongoose.model("Comment", commentSchema)

export default Comment
