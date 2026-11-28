/**
 * purchase schema definition — lib/db/models/purchase.js
 *
 * tracks one-time purchases: individual chapters or full story bundles.
 * linked to stripe payment intents for receipts and dispute resolution.
 */

import mongoose from "mongoose"

const purchaseSchema = new mongoose.Schema(
    {
        /* the user who made the purchase */
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* story the purchase belongs to */
        story: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Story",
            required: true,
        },
        /*
         * chapter ref is null for full-story purchases.
         * populated only for single-chapter purchases.
         */
        chapter: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chapter",
            default: null,
        },
        /* "chapter" = single chapter, "story" = full story bundle */
        purchaseType: {
            type: String,
            enum: ["chapter", "story"],
            required: true,
        },
        /* amount the reader actually paid in usd cents */
        amountPaid: {
            type: Number,
            required: true,
            min: 0,
        },
        /* coupon code applied, if any */
        couponCode: {
            type: String,
            default: null,
            trim: true,
            uppercase: true,
        },
        /* discount percentage applied from coupon */
        discountApplied: {
            type: Number,
            default: 0,
            min: 0,
            max: 100,
        },
        /* stripe payment intent id — for refunds and receipts */
        stripePaymentIntentId: {
            type: String,
            required: true,
            unique: true,
        },
        /* stripe checkout session id */
        stripeSessionId: {
            type: String,
            default: "",
        },
        /* fulfilled = stripe confirmed payment, pending = waiting, failed = declined */
        status: {
            type: String,
            enum: ["pending", "fulfilled", "failed", "refunded"],
            default: "pending",
        },
        /* monthly purchase count snapshot — full story purchases count toward the 3/month limit */
        purchaseMonth: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
)

/* lookup indexes */
purchaseSchema.index({ user: 1, story: 1 })
purchaseSchema.index({ user: 1, chapter: 1 })
purchaseSchema.index({ stripePaymentIntentId: 1 })
purchaseSchema.index({
    user: 1,
    purchaseType: 1,
    purchaseMonth: 1,
})

const Purchase = mongoose.models.Purchase || mongoose.model("Purchase", purchaseSchema)

export default Purchase
