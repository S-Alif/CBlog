/**
 * follow relationship schema — lib/db/models/follow.js
 *
 * models directed follower-to-author edges between reader and writer accounts.
 * guarantees uniqueness per pair with compound indexing and omits version keys.
 */

import mongoose from "mongoose"

const followSchema = new mongoose.Schema(
    {
        /* reader or member initiating the follow */
        follower: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        /* target writer or creator being followed */
        following: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
)

/* enforce single unique follow edge per follower/author pair */
followSchema.index(
    {
        follower: 1,
        following: 1,
    },
    {
        unique: true,
    }
)

/* fast feed lookup for authors followed by a reader */
followSchema.index({
    follower: 1,
    createdAt: -1,
})

/* fast follower count and subscriber roster lookup for an author */
followSchema.index({
    following: 1,
    createdAt: -1,
})

const Follow = mongoose.models.Follow || mongoose.model("Follow", followSchema)

export default Follow
