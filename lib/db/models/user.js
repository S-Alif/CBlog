/**
 * user schema definition — lib/db/models/user.js
 *
 * handles all user accounts (readers, writers, editors, mods, admins).
 * writers share the same base model as readers with elevated permissions.
 */

import mongoose from "mongoose"

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "name is required"],
            trim: true,
            minlength: [2, "name must be at least 2 characters"],
            maxlength: [50, "name cannot exceed 50 characters"],
        },
        email: {
            type: String,
            required: [true, "email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: [true, "password is required"],
            select: false,
        },
        role: {
            type: String,
            enum: ["reader", "writer", "editor", "moderator", "admin"],
            default: "reader",
        },
        isEmailVerified: {
            type: Boolean,
            default: false,
        },
        emailVerificationToken: {
            type: String,
            select: false,
        },
        emailVerificationExpires: {
            type: Date,
            select: false,
        },
        passwordResetToken: {
            type: String,
            select: false,
        },
        passwordResetExpires: {
            type: Date,
            select: false,
        },
        bio: {
            type: String,
            maxlength: [500, "bio cannot exceed 500 characters"],
            default: "",
        },
        avatar: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
)

/* quick lookup index for email queries during login and registration */
userSchema.index({ email: 1 })

/**
 * reuse existing compiled model if next dev reloads the file
 */
const User = mongoose.models.User || mongoose.model("User", userSchema)

export default User
