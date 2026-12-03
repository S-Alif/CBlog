/**
 * public user profile page — app/(main)/profile/[id]/page.jsx
 *
 * public author and reader showcase page.
 * server component rendered purely on server without leaking sensitive user data.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import mongoose from "mongoose"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { ROLE_BADGE_STYLES, ROLE_LABELS, ROLES } from "@/lib/constants/roles"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { getUserLibrary } from "@/lib/story/library"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import PurchasedLibrarySection from "@/components/story/purchased-library-section"

/* disable instant navigation prerender check for dynamic database lookup */
export const instant = false

/**
 * dynamic page metadata generation.
 *
 * @param {Object} props — route props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<Object>} page metadata
 */
export async function generateMetadata({ params }) {
    const { id } = await params

    try {
        await connectToDatabase()

        /* lookup user by id or username */
        const isObjectId = mongoose.Types.ObjectId.isValid(id)
        const [user, fallbackOgImage] = await Promise.all([
            isObjectId
                ? User.findById(id).select("name username bio isBanned avatar")
                : User.findOne({ username: id.toLowerCase() }).select("name username bio isBanned avatar"),
            getGlobalFallbackOgImage(),
        ])

        if (!user) {
            return {
                title: "User Not Found",
                robots: {
                    index: false,
                    follow: false,
                },
            }
        }

        const profileHandle = user.username || user._id.toString()

        return buildContentSeoMetadata({
            isPublished: !user.isBanned,
            fallbackTitle: "Profile Unavailable",
            title: `${user.name} (@${user.username || "user"})`,
            description: user.bio || `Read articles and stories by ${user.name} on StoryBlogs.`,
            canonicalPath: `/profile/${profileHandle}`,
            shareImage: user.avatar || "",
            fallbackOgImage,
            ogType: "profile",
        })
    } catch {
        return {
            title: "StoryBlogs Profile",
        }
    }
}

/**
 * public profile view component.
 *
 * @param {Object} props — component props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} public profile screen
 */
export default async function ProfilePage({ params }) {
    const { id } = await params
    await connectToDatabase()

    /* query target user */
    const isObjectId = mongoose.Types.ObjectId.isValid(id)
    const user = isObjectId
        ? await User.findById(id)
        : await User.findOne({ username: id.toLowerCase() })

    if (!user) {
        notFound()
    }

    /* check if active viewer owns this profile */
    const session = await getSession()
    const isOwner = session?.userId === user._id.toString()
    const ownerLibrary = isOwner ? await getUserLibrary(user._id.toString()) : null

    /* format join timestamp */
    const formattedJoinDate = new Date(user.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    })

    /* translate opaque db role codes into logical roles and styles */
    const userRoleInfo = serializeUserRoles(user)
    const displayRoles = userRoleInfo.roles.length > 0 ? userRoleInfo.roles : [ROLES.READER]

    return (
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-10">
            {/* profile header banner */}
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                    {/* avatar and user summary */}
                    <div className="flex items-center gap-5">
                        {/* avatar display image or initials */}
                        <div className="h-20 w-20 rounded-full border border-border bg-surface-hover overflow-hidden flex items-center justify-center shrink-0">
                            {user.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt={user.name}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <span className="text-2xl font-bold text-muted">
                                    {user.name?.[0]?.toUpperCase() || "U"}
                                </span>
                            )}
                        </div>

                        {/* name, handle and role */}
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                    {user.name}
                                </h1>
                                {displayRoles.map((roleKey) => {
                                    const badgeStyle = ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                                    const roleLabel = ROLE_LABELS[roleKey] || roleKey
                                    return (
                                        <span
                                            key={roleKey}
                                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeStyle}`}
                                        >
                                            {roleLabel}
                                        </span>
                                    )
                                })}
                            </div>

                            {user.username && (
                                <p className="text-sm text-muted">
                                    @{user.username}
                                </p>
                            )}

                            <p className="text-xs text-muted">
                                Joined {formattedJoinDate}
                            </p>
                        </div>
                    </div>

                    {/* edit profile action button for profile owner */}
                    {isOwner && (
                        <Link
                            href="/settings"
                            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors"
                        >
                            Edit Profile
                        </Link>
                    )}
                </div>

                {/* author bio section */}
                {user.bio && (
                    <div className="pt-4 border-t border-border">
                        <p className="text-sm text-foreground-secondary leading-relaxed whitespace-pre-line">
                            {user.bio}
                        </p>
                    </div>
                )}

                {/* author social links bar */}
                {user.socialLinks && (
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                        {user.socialLinks.website && (
                            <a
                                href={user.socialLinks.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-accent hover:text-accent-hover transition-colors flex items-center gap-1"
                            >
                                <span>🌐</span>
                                <span>Website</span>
                            </a>
                        )}

                        {user.socialLinks.twitter && (
                            <a
                                href={`https://x.com/${user.socialLinks.twitter.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-accent hover:text-accent-hover transition-colors flex items-center gap-1"
                            >
                                <span>🐦</span>
                                <span>Twitter</span>
                            </a>
                        )}

                        {user.socialLinks.github && (
                            <a
                                href={`https://github.com/${user.socialLinks.github}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-accent hover:text-accent-hover transition-colors flex items-center gap-1"
                            >
                                <span>💻</span>
                                <span>GitHub</span>
                            </a>
                        )}

                        {user.socialLinks.linkedin && (
                            <a
                                href={`https://linkedin.com/in/${user.socialLinks.linkedin}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-accent hover:text-accent-hover transition-colors flex items-center gap-1"
                            >
                                <span>💼</span>
                                <span>LinkedIn</span>
                            </a>
                        )}
                    </div>
                )}
            </div>

            {/* private purchased library visible only to profile owner */}
            {isOwner && ownerLibrary && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <h2 className="text-sm font-semibold text-foreground">
                            My Purchased Library ({ownerLibrary.totalUnlockedCount})
                        </h2>
                        <span className="text-xs text-muted">
                            Private to you
                        </span>
                    </div>

                    <PurchasedLibrarySection
                        library={ownerLibrary}
                        emptyMessage="Stories and chapters you purchase will appear in your library."
                    />
                </div>
            )}

            {/* published content tabs section */}
            <div className="space-y-6">
                <div className="flex border-b border-border">
                    <button
                        type="button"
                        className="pb-3 border-b-2 border-accent text-sm font-medium text-foreground"
                    >
                        Publications
                    </button>
                </div>

                {/* empty publication placeholder */}
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No published content yet
                    </p>
                    <p className="text-xs text-muted max-w-sm mx-auto">
                        Stories and blogs authored by {user.name} will appear here.
                    </p>
                </div>
            </div>
        </div>
    )
}
