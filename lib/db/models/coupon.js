/**
 * coupon schema definition — lib/db/models/coupon.js
 *
 * writer-created coupon codes — one per story, one-time use per reader.
 * discount is applied before the 70/30 platform revenue split.
 */

import mongoose from "mongoose"

const couponSchema = new mongoose.Schema(
    {
        /* the writer who created this coupon */
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* the story this coupon applies to */
        story: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Story",
            required: true,
            unique: true,
        },
        /* reader-facing discount code, stored uppercase */
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true,
            minlength: [4, "coupon code must be at least 4 characters"],
            maxlength: [20, "coupon code cannot exceed 20 characters"],
        },
        /* discount percentage the writer chose (1-99) */
        discountPercent: {
            type: Number,
            required: true,
            min: [1, "discount must be at least 1%"],
            max: [99, "discount cannot exceed 99%"],
        },
        /* list of user ids who have already redeemed this coupon */
        usedBy: {
            type: [mongoose.Schema.Types.ObjectId],
            default: [],
        },
        /* whether the writer has deactivated this coupon */
        isActive: {
            type: Boolean,
            default: true,
        },
        /* optional expiry date — null means no expiry */
        expiresAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* fast lookup by story and author */
couponSchema.index({ story: 1, author: 1 })

const Coupon = mongoose.models.Coupon || mongoose.model("Coupon", couponSchema)

export default Coupon
