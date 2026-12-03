/**
 * blog schema definition — lib/db/models/blog.js
 *
 * mongoose schema for blog posts authored by writers and platform staff.
 * blogs are completely free to write and read, but go through editorial moderation.
 */

import mongoose from "mongoose"

const blogSchema = new mongoose.Schema(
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
        content: {
            type: String,
            required: [true, "content is required"],
        },
        excerpt: {
            type: String,
            trim: true,
            maxlength: [300, "excerpt cannot exceed 300 characters"],
            default: "",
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
                "pending",
                "approved",
                "published",
                "needs_revision",
                "rejected",
                "removed",
            ],
            default: "draft",
        },
        tags: {
            type: [String],
            default: [],
        },
        readTimeMinutes: {
            type: Number,
            default: 1,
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
        revisionNote: {
            type: String,
            default: "",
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
        publishedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* compound indexes for author, status, tag, and popularity queries */
blogSchema.index({ author: 1 })
blogSchema.index({ tags: 1 })
blogSchema.index({
    status: 1,
    publishedAt: -1,
    createdAt: -1,
})
blogSchema.index({
    status: 1,
    viewsCount: -1,
})

/**
 * reuse existing compiled model if hot reloading in dev
 */
const Blog = mongoose.models.Blog || mongoose.model("Blog", blogSchema)

export default Blog
