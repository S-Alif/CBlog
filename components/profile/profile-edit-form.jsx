/**
 * profile edit form — components/profile/profile-edit-form.jsx
 *
 * interactive form allowing authenticated users to update their profile
 * information, social links, and upload a new profile picture.
 */

"use client"

import { useState, useTransition } from "react"
import { profileUpdateSchema } from "@/lib/auth/validation"
import { updateProfileAction } from "@/lib/actions/profile/update-profile-action"

const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
]
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024

/**
 * client form component for updating user profile.
 *
 * @param {Object} props — component props
 * @param {Object} props.user — current user data from database
 * @returns {JSX.Element} profile settings form
 */
export default function ProfileEditForm({ user }) {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)
    const [previewAvatar, setPreviewAvatar] = useState(user?.avatar || "")

    /**
     * handles local avatar image selection and sets live preview.
     *
     * @param {React.ChangeEvent<HTMLInputElement>} event — file input change event
     */
    function handleAvatarChange(event) {
        const file = event.target.files?.[0]
        if (file) {
            const objectUrl = URL.createObjectURL(file)
            setPreviewAvatar(objectUrl)
        }
    }

    /**
     * validates profile fields and avatar file on client before uploading.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = profileUpdateSchema.safeParse({
            name: formData.get("name"),
            username: formData.get("username") || "",
            bio: formData.get("bio") || "",
            website: formData.get("website") || "",
            twitter: formData.get("twitter") || "",
            github: formData.get("github") || "",
            linkedin: formData.get("linkedin") || "",
        })

        const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors

        /* validate optional avatar file size and mime type before upload */
        const avatarFile = formData.get("avatar")
        if (avatarFile && typeof avatarFile === "object" && avatarFile.size > 0) {
            if (!ALLOWED_MIME_TYPES.includes(avatarFile.type)) {
                errors.avatar = ["only jpeg, png, and webp images are allowed"]
            } else if (avatarFile.size > MAX_FILE_SIZE_BYTES) {
                errors.avatar = ["image size cannot exceed 2mb"]
            }
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await updateProfileAction(formData)
            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6"
        >
            {/* success status alert */}
            {serverState?.success && (
                <div className="rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-sm text-success">
                    {serverState.message}
                </div>
            )}

            {/* general error alert */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* avatar upload section */}
            <div className="space-y-3">
                <label className="block text-sm font-medium text-foreground">
                    Profile Avatar
                </label>
                <div className="flex items-center gap-5">
                    {/* avatar preview circle */}
                    <div className="relative h-20 w-20 rounded-full border border-border bg-surface overflow-hidden flex items-center justify-center shrink-0">
                        {previewAvatar ? (
                            <img
                                src={previewAvatar}
                                alt="avatar preview"
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <span className="text-2xl font-bold text-muted">
                                {user?.name?.[0]?.toUpperCase() || "U"}
                            </span>
                        )}
                    </div>

                    {/* file picker button */}
                    <div className="space-y-1">
                        <input
                            id="avatar-input"
                            name="avatar"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarChange}
                            className="text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-surface-hover file:cursor-pointer"
                        />
                        <p className="text-xs text-muted">
                            supports jpeg, png, or webp (max 2mb)
                        </p>
                    </div>
                </div>
                {/* avatar field error */}
                {fieldErrors?.avatar && (
                    <p className="text-sm text-destructive">{fieldErrors.avatar[0]}</p>
                )}
            </div>

            {/* full name input field */}
            <div className="space-y-2">
                <label
                    htmlFor="name"
                    className="block text-sm font-medium text-foreground"
                >
                    Display Name
                </label>
                <input
                    id="name"
                    name="name"
                    type="text"
                    defaultValue={user?.name || ""}
                    placeholder="Your display name"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
                {/* name validation errors */}
                {fieldErrors?.name && (
                    <p className="text-sm text-destructive">{fieldErrors.name[0]}</p>
                )}
            </div>

            {/* username handle input */}
            <div className="space-y-2">
                <label
                    htmlFor="username"
                    className="block text-sm font-medium text-foreground"
                >
                    Username
                </label>
                <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm text-muted select-none">
                        @
                    </span>
                    <input
                        id="username"
                        name="username"
                        type="text"
                        defaultValue={user?.username || ""}
                        placeholder="username"
                        className="w-full rounded-lg border border-border bg-surface pl-8 pr-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                    />
                </div>
                {/* username validation error */}
                {fieldErrors?.username && (
                    <p className="text-sm text-destructive">{fieldErrors.username[0]}</p>
                )}
            </div>

            {/* bio input textarea */}
            <div className="space-y-2">
                <label
                    htmlFor="bio"
                    className="block text-sm font-medium text-foreground"
                >
                    Bio
                </label>
                <textarea
                    id="bio"
                    name="bio"
                    rows={4}
                    defaultValue={user?.bio || ""}
                    placeholder="Tell readers about yourself..."
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors resize-none"
                />
                {/* bio validation error */}
                {fieldErrors?.bio && (
                    <p className="text-sm text-destructive">{fieldErrors.bio[0]}</p>
                )}
            </div>

            {/* social links section */}
            <div className="space-y-4 pt-2 border-t border-border">
                <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">
                    Social Links
                </h3>

                {/* personal website input */}
                <div className="space-y-1">
                    <label
                        htmlFor="website"
                        className="block text-xs font-medium text-muted"
                    >
                        Website / Portfolio
                    </label>
                    <input
                        id="website"
                        name="website"
                        type="url"
                        defaultValue={user?.socialLinks?.website || ""}
                        placeholder="https://yourwebsite.com"
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                    />
                    {fieldErrors?.website && (
                        <p className="text-xs text-destructive">{fieldErrors.website[0]}</p>
                    )}
                </div>

                {/* twitter handle input */}
                <div className="space-y-1">
                    <label
                        htmlFor="twitter"
                        className="block text-xs font-medium text-muted"
                    >
                        Twitter / X Handle
                    </label>
                    <input
                        id="twitter"
                        name="twitter"
                        type="text"
                        defaultValue={user?.socialLinks?.twitter || ""}
                        placeholder="@handle"
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                    />
                </div>

                {/* github username input */}
                <div className="space-y-1">
                    <label
                        htmlFor="github"
                        className="block text-xs font-medium text-muted"
                    >
                        GitHub Username
                    </label>
                    <input
                        id="github"
                        name="github"
                        type="text"
                        defaultValue={user?.socialLinks?.github || ""}
                        placeholder="github-username"
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                    />
                </div>

                {/* linkedin handle input */}
                <div className="space-y-1">
                    <label
                        htmlFor="linkedin"
                        className="block text-xs font-medium text-muted"
                    >
                        LinkedIn Handle
                    </label>
                    <input
                        id="linkedin"
                        name="linkedin"
                        type="text"
                        defaultValue={user?.socialLinks?.linkedin || ""}
                        placeholder="linkedin-username"
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                    />
                </div>
            </div>

            {/* save changes submit button */}
            <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                {isPending ? "Saving changes..." : "Save Profile"}
            </button>
        </form>
    )
}
