/**
 * story schema definition — lib/db/models/story.js
 *
 * mongoose schema for serialized fiction stories and novels.
 * stories skip editorial pre-moderation to protect author intellectual property.
 */

import mongoose from "mongoose"

const storySchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "title is required"],
            trim: true,
            maxlength: [200, "title cannot exceed 200 characters"],
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        synopsis: {
            type: String,
            required: [true, "synopsis is required"],
            trim: true,
            maxlength: [2000, "synopsis cannot exceed 2000 characters"],
        },
        coverImage: {
            type: String,
            default: "",
            trim: true,
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        status: {
            type: String,
            enum: [
                "draft",
                "published",
                "archived",
                "removed",
            ],
            default: "draft",
        },
        genres: {
            type: [String],
            default: [],
        },
        isFreePreview: {
            type: Boolean,
            default: false,
        },
        isPlatformStory: {
            type: Boolean,
            default: false,
        },
        isFeatured: {
            type: Boolean,
            default: false,
        },
        price: {
            type: Number,
            default: 0,
            min: [0, "price cannot be negative"],
        },
        discountPercent: {
            type: Number,
            default: 15,
            min: 0,
            max: 100,
        },
        chaptersCount: {
            type: Number,
            default: 0,
        },
        reportCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        isFlaggedForReview: {
            type: Boolean,
            default: false,
        },
        removalReason: {
            type: String,
            default: "",
            trim: true,
        },
        viewsCount: {
            type: Number,
            default: 0,
        },
        seo: {
            metaTitle: {
                type: String,
                trim: true,
                maxlength: [100, "meta title cannot exceed 100 characters"],
                default: "",
            },
            metaDescription: {
                type: String,
                trim: true,
                maxlength: [200, "meta description cannot exceed 200 characters"],
                default: "",
            },
            shareImage: {
                type: String,
                trim: true,
                default: "",
            },
        },
        publishedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* compound indexes for fast discovery, genre, curation, and popularity queries */
storySchema.index({ author: 1 })
storySchema.index({ genres: 1 })
storySchema.index({
    status: 1,
    createdAt: -1,
})
storySchema.index({
    isFeatured: 1,
    status: 1,
})
storySchema.index({
    isPlatformStory: 1,
    status: 1,
})
storySchema.index({
    status: 1,
    viewsCount: -1,
})

const Story = mongoose.models.Story || mongoose.model("Story", storySchema)

export default Story
