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
import EditorialPageView from "@/components/layout/editorial-page-view"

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
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* page title header */}
            <div className="space-y-1 border-t-2 border-foreground/85 pt-4">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                    Account Preferences
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Profile Settings
                </h1>
                <p className="text-xs text-muted">
                    Update your personal details, public avatar, and author biography.
                </p>
            </div>

            {/* settings card wrapper */}
            <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-2xs">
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
        </EditorialPageView>
    )
}
