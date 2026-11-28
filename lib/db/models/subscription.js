/**
 * subscription schema definition — lib/db/models/subscription.js
 *
 * tracks the $3.99/month subscription that gives readers 3 story slots per month.
 * maps 1:1 to a stripe subscription object.
 */

import mongoose from "mongoose"

const subscriptionSchema = new mongoose.Schema(
    {
        /* the subscriber */
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },
        /* stripe subscription id — used for cancellation and upgrades */
        stripeSubscriptionId: {
            type: String,
            required: true,
            unique: true,
        },
        /* stripe customer id — reused across subscription restarts */
        stripeCustomerId: {
            type: String,
            required: true,
        },
        /* current billing status from stripe */
        status: {
            type: String,
            enum: [
                "active",
                "past_due",
                "canceled",
                "unpaid",
                "trialing",
                "incomplete",
                "incomplete_expired",
            ],
            default: "incomplete",
        },
        /* when the current billing period started */
        currentPeriodStart: {
            type: Date,
            required: true,
        },
        /* when the current billing period ends — slots reset at this point */
        currentPeriodEnd: {
            type: Date,
            required: true,
        },
        /* how many story slots the reader has used this period (max 3) */
        slotsUsedThisPeriod: {
            type: Number,
            default: 0,
            min: 0,
            max: 3,
        },
        /*
         * which stories were unlocked with slots this period.
         * [ { storyId, unlockedAt, chaptersUnlocked } ]
         */
        slotEntries: {
            type: [
                {
                    story: {
                        type: mongoose.Schema.Types.ObjectId,
                        ref: "Story",
                    },
                    unlockedAt: {
                        type: Date,
                        default: Date.now,
                    },
                    /*
                     * for stories ≤3 chapters: full story unlocked.
                     * for stories >3 chapters: 3 specific chapters unlocked.
                     */
                    chaptersUnlocked: {
                        type: [Number],
                        default: [],
                    },
                },
            ],
            default: [],
        },
        /* whether the reader canceled — still active until period end */
        cancelAtPeriodEnd: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
)

/* lookup by stripe ids */
subscriptionSchema.index({ stripeSubscriptionId: 1 })
subscriptionSchema.index({ stripeCustomerId: 1 })
subscriptionSchema.index({ user: 1 })

const Subscription = mongoose.models.Subscription || mongoose.model("Subscription", subscriptionSchema)

export default Subscription
