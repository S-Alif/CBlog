/**
 * settings page — app/(main)/settings/page.jsx
 *
 * user preferences and profile editing screen.
 * requires active session and loads current user profile data.
 */

import { Suspense } from "react"
import { redirect } from "next/navigation"
import { requireAuth, getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import ProfileEditForm from "@/components/profile/profile-edit-form"

/* disable instant navigation prerender check since this route reads session cookies */
export const instant = false

export const metadata = {
    title: "Account Settings",
    description: "manage your profile details, avatar, and social links.",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * loads current user data inside suspense boundary.
 *
 * @returns {Promise<JSX.Element>} settings form component
 */
async function SettingsContent() {
    await requireAuth()
    const currentUser = await getCurrentUser()

    if (!currentUser) {
        redirect("/login")
    }

    /* serialize mongoose document to plain object for client component */
    const serializedRoles = serializeUserRoles(currentUser)
    const plainUserData = {
        name: currentUser.name,
        username: currentUser.username || "",
        email: currentUser.email,
        bio: currentUser.bio || "",
        avatar: currentUser.avatar || "",
        role: serializedRoles.primaryRole,
        roles: serializedRoles.roles,
        socialLinks: {
            website: currentUser.socialLinks?.website || "",
            twitter: currentUser.socialLinks?.twitter || "",
            github: currentUser.socialLinks?.github || "",
            linkedin: currentUser.socialLinks?.linkedin || "",
        },
    }

    return <ProfileEditForm user={plainUserData} />
}

/**
 * settings page view component.
 *
 * @returns {JSX.Element} settings interface
 */
export default function SettingsPage() {
    return (
        <div className="max-w-2xl mx-auto px-4 py-12">
            {/* page title header */}
            <div className="space-y-1 mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                    Profile Settings
                </h1>
                <p className="text-sm text-muted">
                    Update your personal information, public avatar, and author biography.
                </p>
            </div>

            {/* settings card wrapper */}
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
                <Suspense
                    fallback={
                        <div className="py-12 text-center text-sm text-muted">
                            Loading profile settings...
                        </div>
                    }
                >
                    <SettingsContent />
                </Suspense>
            </div>
        </div>
    )
}
