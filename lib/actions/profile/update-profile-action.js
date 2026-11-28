/**
 * update profile server action — lib/actions/profile/update-profile-action.js
 *
 * handles user profile updates including bio, social links,
 * username uniqueness, and avatar uploads to local storage.
 */

"use server"

import { writeFile, mkdir } from "fs/promises"
import path from "path"
import crypto from "crypto"
import User from "@/lib/db/models/user"
import { profileUpdateSchema } from "@/lib/auth/validation"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/* allowed avatar mime types */
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
]

/* maximum upload size: 2mb */
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024

const handleUpdateProfile = createAction({
    requireAuth: true,
    schema: profileUpdateSchema,
    revalidationTags: ({ session }) => [
        "profile",
        `profile-${session.userId}`,
        "settings",
    ],
    errorMessage: "failed to update profile. please try again.",
    handler: async ({ data, session, formData }) => {
        const {
            name,
            username,
            bio,
            website,
            twitter,
            github,
            linkedin,
        } = data

        /* reject username collisions with other accounts */
        if (username) {
            const existingUserWithUsername = await User.findOne({
                username,
                _id: { $ne: session.userId },
            })

            if (existingUserWithUsername) {
                throw new Error("this username is already taken.", {
                    cause: {
                        username: ["this username is already taken"],
                    },
                })
            }
        }

        /* process optional avatar upload from multipart formdata */
        const avatarFile = formData?.get("avatar")
        let avatarRelativePath = undefined

        if (avatarFile && typeof avatarFile === "object" && avatarFile.size > 0) {
            if (!ALLOWED_MIME_TYPES.includes(avatarFile.type)) {
                throw new Error("only jpeg, png, and webp images are allowed.", {
                    cause: {
                        avatar: ["only jpeg, png, and webp images are allowed"],
                    },
                })
            }

            if (avatarFile.size > MAX_FILE_SIZE_BYTES) {
                throw new Error("image size cannot exceed 2mb.", {
                    cause: {
                        avatar: ["image size cannot exceed 2mb"],
                    },
                })
            }

            const extensionMap = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp",
            }
            const fileExtension = extensionMap[avatarFile.type] || "webp"

            const fileHash = crypto.randomBytes(8).toString("hex")
            const fileName = `${session.userId}-${fileHash}.${fileExtension}`

            const uploadsDirectory = path.join(process.cwd(), "public", "uploads", "avatars")
            await mkdir(uploadsDirectory, { recursive: true })

            const fileBytes = await avatarFile.arrayBuffer()
            const fileBuffer = Buffer.from(fileBytes)
            const targetFilePath = path.join(uploadsDirectory, fileName)

            await writeFile(targetFilePath, fileBuffer)

            avatarRelativePath = `/uploads/avatars/${fileName}`
        }

        const updateData = {
            name,
            bio: bio || "",
            socialLinks: {
                website: website || "",
                twitter: twitter || "",
                github: github || "",
                linkedin: linkedin || "",
            },
        }

        if (username) {
            updateData.username = username
        }

        if (avatarRelativePath) {
            updateData.avatar = avatarRelativePath
        }

        await User.findByIdAndUpdate(session.userId, updateData)

        return actionSuccess("profile updated successfully", {
            avatar: avatarRelativePath || null,
        })
    },
})

/**
 * updates user profile details and processes avatar image upload.
 *
 * @param {FormData|Object} input — multipart formdata or validated profile fields
 * @returns {Promise<Object>} unified action response
 */
export async function updateProfileAction(input) {
    return handleUpdateProfile(input)
}
