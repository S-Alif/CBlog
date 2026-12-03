/**
 * update profile server action — lib/actions/profile/update-profile-action.js
 *
 * handles user profile updates including bio, social links,
 * username uniqueness, and avatar uploads to local storage.
 */

"use server"

import User from "@/lib/db/models/user"
import { profileUpdateSchema } from "@/lib/auth/validation"
import { AVATAR_UPLOAD } from "@/lib/constants/content"
import { saveUploadedImage } from "@/lib/utils/upload"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * updates user profile details and processes avatar image upload.
 */
export const updateProfileAction = createAction({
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
        const avatarRelativePath = await saveUploadedImage({
            file: avatarFile,
            subfolder: "avatars",
            filePrefix: session.userId,
            rules: AVATAR_UPLOAD,
            fieldName: "avatar",
        })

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
