/**
 * chapter schema definition — lib/db/models/chapter.js
 *
 * individual serialized chapters belonging to a story.
 * content is encrypted at rest using aes-256-gcm.
 */

import mongoose from "mongoose"

const chapterSchema = new mongoose.Schema(
    {
        story: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Story",
            required: true,
        },
        chapterNumber: {
            type: Number,
            required: [true, "chapter number is required"],
            min: [1, "chapter number must be positive"],
        },
        title: {
            type: String,
            required: [true, "chapter title is required"],
            trim: true,
            maxlength: [200, "chapter title cannot exceed 200 characters"],
        },
        content: {
            type: String,
            required: [true, "encrypted content is required"],
        },
        iv: {
            type: String,
            required: true,
        },
        authTag: {
            type: String,
            required: true,
        },
        wordCount: {
            type: Number,
            default: 0,
        },
        readTimeMinutes: {
            type: Number,
            default: 1,
        },
        isFree: {
            type: Boolean,
            default: false,
        },
        price: {
            type: Number,
            default: 0,
            min: [0, "price cannot be negative"],
        },
        status: {
            type: String,
            enum: [
                "draft",
                "published",
            ],
            default: "published",
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* compound unique index ensures no duplicate chapter numbers within the same story */
chapterSchema.index(
    {
        story: 1,
        chapterNumber: 1,
    },
    {
        unique: true,
    }
)

const Chapter = mongoose.models.Chapter || mongoose.model("Chapter", chapterSchema)

export default Chapter
