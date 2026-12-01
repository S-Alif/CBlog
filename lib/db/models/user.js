/**
 * user schema definition — lib/db/models/user.js
 *
 * handles all user accounts (readers, writers, editors, mods, admins).
 * writers share the same base model as readers with elevated permissions.
 */

import mongoose from "mongoose"
import { getAllDbRoleCodes, toDbRoleCode } from "@/lib/auth/role-mapper"
import { ROLES } from "@/lib/constants/roles"

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "name is required"],
            trim: true,
            minlength: [2, "name must be at least 2 characters"],
            maxlength: [50, "name cannot exceed 50 characters"],
        },
        username: {
            type: String,
            unique: true,
            sparse: true,
            lowercase: true,
            trim: true,
            minlength: [3, "username must be at least 3 characters"],
            maxlength: [30, "username cannot exceed 30 characters"],
            match: [/^[a-z0-9_-]+$/, "username can only contain letters, numbers, underscores, and dashes"],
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
        roles: {
            type: [String],
            required: true,
            default: () => [toDbRoleCode(ROLES.READER)],
            validate: {
                validator: (codes) => {
                    if (!Array.isArray(codes) || codes.length === 0) {
                        return false
                    }
                    const validCodes = getAllDbRoleCodes()
                    return codes.every((code) => validCodes.includes(code))
                },
                message: "invalid user role code provided",
            },
        },
        temporaryRoles: {
            type: [
                {
                    code: {
                        type: String,
                        required: true,
                    },
                    expiresAt: {
                        type: Date,
                        required: true,
                    },
                    grantedBy: {
                        type: mongoose.Schema.Types.ObjectId,
                        ref: "User",
                        default: null,
                    },
                    reason: {
                        type: String,
                        default: "",
                        trim: true,
                    },
                    createdAt: {
                        type: Date,
                        default: Date.now,
                    },
                },
            ],
            default: [],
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
        socialLinks: {
            website: {
                type: String,
                default: "",
                trim: true,
            },
            twitter: {
                type: String,
                default: "",
                trim: true,
            },
            github: {
                type: String,
                default: "",
                trim: true,
            },
            linkedin: {
                type: String,
                default: "",
                trim: true,
            },
        },
        warningsCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        warningNotes: {
            type: [
                {
                    reason: {
                        type: String,
                        required: true,
                    },
                    issuedBy: {
                        type: mongoose.Schema.Types.ObjectId,
                        ref: "User",
                    },
                    createdAt: {
                        type: Date,
                        default: Date.now,
                    },
                },
            ],
            default: [],
        },
        isBanned: {
            type: Boolean,
            default: false,
        },
        banReason: {
            type: String,
            default: "",
            trim: true,
        },
        bannedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
)

/* quick lookup indexes for email, username, and active roles */
userSchema.index({ email: 1 })
userSchema.index({ username: 1 })
userSchema.index({ roles: 1 })

/**
 * reuse existing compiled model if next dev reloads the file
 */
const User = mongoose.models.User || mongoose.model("User", userSchema)

export default User
