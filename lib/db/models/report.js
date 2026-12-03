/**
 * report schema definition — lib/db/models/report.js
 *
 * tracks reader/writer reports against published blogs and stories.
 * one unique report per user per target; 5+ unique reports trigger auto-flagging.
 */

import mongoose from "mongoose"

const reportSchema = new mongoose.Schema(
    {
        /* content category being reported */
        targetType: {
            type: String,
            enum: ["blog", "story"],
            required: true,
        },
        /* dynamic model name for mongoose refPath population */
        targetModel: {
            type: String,
            enum: ["Blog", "Story"],
            required: true,
        },
        /* referenced blog or story document id */
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            refPath: "targetModel",
            required: true,
        },
        /* user who submitted the report */
        reporter: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* structured policy violation category */
        reason: {
            type: String,
            enum: [
                "plagiarism",
                "offensive",
                "harassment",
                "spam",
                "copyright",
                "misinformation",
                "other",
            ],
            required: true,
        },
        /* reporter explanation and supporting details */
        evidence: {
            type: String,
            required: [true, "evidence details are required"],
            trim: true,
            minlength: [10, "please provide at least 10 characters of context"],
            maxlength: [1500, "evidence cannot exceed 1500 characters"],
        },
        /* moderation lifecycle state */
        status: {
            type: String,
            enum: [
                "pending",
                "flagged",
                "dismissed",
                "actioned",
            ],
            default: "pending",
        },
        /* resolution summary recorded by staff */
        resolutionNote: {
            type: String,
            default: "",
            trim: true,
        },
        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        resolvedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* enforce one unique report per user per piece of content */
reportSchema.index(
    {
        targetType: 1,
        targetId: 1,
        reporter: 1,
    },
    { unique: true }
)

/* fast queue filtering by status and target */
reportSchema.index({
    status: 1,
    createdAt: -1,
})

const Report = mongoose.models.Report || mongoose.model("Report", reportSchema)

export default Report
