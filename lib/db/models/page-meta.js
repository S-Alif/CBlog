/**
 * page metadata schema definition — lib/db/models/page-meta.js
 *
 * stores admin/curator-managed seo overrides and uploaded opengraph
 * banner images for static and platform pages.
 */

import mongoose from "mongoose"

const pageMetaSchema = new mongoose.Schema(
    {
        /* normalized route path (e.g. "/", "/subscribe", "/login") */
        routePath: {
            type: String,
            required: [true, "route path is required"],
            unique: true,
            trim: true,
        },
        title: {
            type: String,
            required: [true, "meta title is required"],
            trim: true,
            maxlength: [100, "meta title cannot exceed 100 characters"],
        },
        description: {
            type: String,
            required: [true, "meta description is required"],
            trim: true,
            maxlength: [200, "meta description cannot exceed 200 characters"],
        },
        /* locally uploaded platform asset path (/uploads/seo/...) or external url */
        ogImage: {
            type: String,
            default: "",
            trim: true,
        },
        /* optional custom canonical override; defaults to auto-generated route path */
        canonicalUrl: {
            type: String,
            default: "",
            trim: true,
        },
        noIndex: {
            type: Boolean,
            default: false,
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

const PageMeta = mongoose.models.PageMeta || mongoose.model("PageMeta", pageMetaSchema)

export default PageMeta
