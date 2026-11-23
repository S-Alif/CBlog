/**
 * profile server actions — app/actions/profile-actions.js
 *
 * handles user profile updates including text metadata and avatar uploads.
 * stores avatars directly on local storage under public/uploads/avatars.
 */

"use server"

import { revalidatePath } from "next/cache"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import crypto from "crypto"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { requireAuth } from "@/lib/auth/permissions"
import { profileUpdateSchema } from "@/lib/auth/validation"

/* allowed avatar mime types */
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
]

/* maximum upload size: 2mb */
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024

/**
 * updates user profile details and processes avatar image upload.
 *
 * @param {Object} previousState — previous state passed from useActionState
 * @param {FormData} formData — multipart form payload containing fields and file
 * @returns {Promise<Object>} status result or field errors
 */
export async function updateProfileAction(previousState, formData) {
    const session = await requireAuth()

    /* parse form text fields */
    const rawData = {
        name: formData.get("name"),
        username: formData.get("username") || "",
        bio: formData.get("bio") || "",
        website: formData.get("website") || "",
        twitter: formData.get("twitter") || "",
        github: formData.get("github") || "",
        linkedin: formData.get("linkedin") || "",
    }

    /* validate form fields */
    const validationResult = profileUpdateSchema.safeParse(rawData)

    if (!validationResult.success) {
        return {
            errors: validationResult.error.flatten().fieldErrors,
        }
    }

    const {
        name,
        username,
        bio,
        website,
        twitter,
        github,
        linkedin,
    } = validationResult.data

    try {
        await connectToDatabase()

        /* check username uniqueness if provided */
        if (username) {
            const existingUserWithUsername = await User.findOne({
                username,
                _id: { $ne: session.userId },
            })

            if (existingUserWithUsername) {
                return {
                    errors: {
                        username: ["this username is already taken"],
                    },
                }
            }
        }

        /* handle avatar file upload if one was selected */
        const avatarFile = formData.get("avatar")
        let avatarRelativePath = undefined

        if (avatarFile && typeof avatarFile === "object" && avatarFile.size > 0) {
            /* validate file format */
            if (!ALLOWED_MIME_TYPES.includes(avatarFile.type)) {
                return {
                    errors: {
                        avatar: ["only jpeg, png, and webp images are allowed"],
                    },
                }
            }

            /* validate file size */
            if (avatarFile.size > MAX_FILE_SIZE_BYTES) {
                return {
                    errors: {
                        avatar: ["image size cannot exceed 2mb"],
                    },
                }
            }

            /* derive file extension from mime */
            const extensionMap = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp",
            }
            const fileExtension = extensionMap[avatarFile.type] || "webp"

            /* generate secure random hash for file name */
            const fileHash = crypto.randomBytes(8).toString("hex")
            const fileName = `${session.userId}-${fileHash}.${fileExtension}`

            /* target destination directory on local vps filesystem */
            const uploadsDirectory = path.join(process.cwd(), "public", "uploads", "avatars")
            await mkdir(uploadsDirectory, { recursive: true })

            /* convert web stream file into node buffer and save */
            const fileBytes = await avatarFile.arrayBuffer()
            const fileBuffer = Buffer.from(fileBytes)
            const targetFilePath = path.join(uploadsDirectory, fileName)

            await writeFile(targetFilePath, fileBuffer)

            avatarRelativePath = `/uploads/avatars/${fileName}`
        }

        /* build update payload */
        const updateData = {
            name,
            bio,
            socialLinks: {
                website,
                twitter,
                github,
                linkedin,
            },
        }

        if (username) {
            updateData.username = username
        }

        if (avatarRelativePath) {
            updateData.avatar = avatarRelativePath
        }

        /* update user document in mongodb */
        await User.findByIdAndUpdate(session.userId, updateData)

        /* revalidate user pages */
        revalidatePath("/settings")
        revalidatePath(`/profile/${session.userId}`)

        return {
            success: true,
            message: "profile updated successfully",
        }

    } catch (error) {
        console.error("profile update error:", error)
        return {
            message: "failed to update profile. please try again.",
        }
    }
}
