/**
 * profile edit form — components/profile/profile-edit-form.jsx
 *
 * interactive form allowing authenticated users to update their profile
 * information, social links, and upload a new profile picture.
 */

"use client"

import { useActionState, useState } from "react"
import { updateProfileAction } from "@/app/actions/profile-actions"

/**
 * client form component for updating user profile.
 *
 * @param {Object} props — component props
 * @param {Object} props.user — current user data from database
 * @returns {JSX.Element} profile settings form
 */
export default function ProfileEditForm({ user }) {
    const [state, formAction, isPending] = useActionState(updateProfileAction, undefined)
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

    return (
        <form
            action={formAction}
            className="space-y-6"
        >
            {/* success status alert */}
            {state?.success && (
                <div className="rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-sm text-success">
                    {state.message}
                </div>
            )}

            {/* general error alert */}
            {state?.message && !state?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {state.message}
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
                {state?.errors?.avatar && (
                    <p className="text-sm text-destructive">{state.errors.avatar[0]}</p>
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
                {state?.errors?.name && (
                    <p className="text-sm text-destructive">{state.errors.name[0]}</p>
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
                {state?.errors?.username && (
                    <p className="text-sm text-destructive">{state.errors.username[0]}</p>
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
                {state?.errors?.bio && (
                    <p className="text-sm text-destructive">{state.errors.bio[0]}</p>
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
                    {state?.errors?.website && (
                        <p className="text-xs text-destructive">{state.errors.website[0]}</p>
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
