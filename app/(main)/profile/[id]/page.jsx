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
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { getCurrentUser } from "@/lib/auth/permissions"
import {
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
    hasAnyRole,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { BLOG_STATUS, STORY_STATUS } from "@/lib/constants/content"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { getUserLibrary } from "@/lib/story/library"
import { getFollowSummary } from "@/lib/follow/queries"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import PurchasedLibrarySection from "@/components/story/purchased-library-section"
import StoryCard from "@/components/discovery/story-card"
import BlogCard from "@/components/discovery/blog-card"
import FollowButton from "@/components/follow/follow-button"
import EditorialPageView from "@/components/layout/editorial-page-view"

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

    /* check if active viewer owns this profile and load library, follow state, + authored works */
    const session = await getSession()
    const isOwner = session?.userId === user._id.toString()

    const [
        ownerLibrary,
        authoredStories,
        authoredBlogs,
        followSummary,
        viewerAccount,
    ] = await Promise.all([
        isOwner ? getUserLibrary(user._id.toString()) : null,
        Story.find({
            author: user._id,
            status: STORY_STATUS.PUBLISHED,
        })
            .populate("author", "name username avatar")
            .sort({ createdAt: -1 })
            .limit(12)
            .lean(),
        Blog.find({
            author: user._id,
            status: BLOG_STATUS.PUBLISHED,
        })
            .select("-content")
            .populate("author", "name username avatar")
            .sort({ publishedAt: -1, createdAt: -1 })
            .limit(12)
            .lean(),
        getFollowSummary({
            targetUserId: user._id.toString(),
            viewerId: session?.userId || null,
        }),
        session?.userId ? getCurrentUser() : null,
    ])

    const isActiveViewer = Boolean(viewerAccount && !viewerAccount.isBanned)
    const viewerRoles = isActiveViewer ? serializeUserRoles(viewerAccount).roles : []
    const canViewerFollow = hasPermission(viewerRoles, PERMISSIONS.FOLLOW_WRITER)
    const targetProfileHandle = user.username || user._id.toString()

    const totalPublications = authoredStories.length + authoredBlogs.length

    /* format join timestamp */
    const formattedJoinDate = new Date(user.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    })

    /* translate opaque db role codes into logical roles and styles */
    const userRoleInfo = serializeUserRoles(user)
    const displayRoles = userRoleInfo.roles.length > 0 ? userRoleInfo.roles : [ROLES.READER]
    const canViewDashboard = isOwner && hasPermission(userRoleInfo.roles, PERMISSIONS.VIEW_OWN_ANALYTICS)
    const canWriteStory = isOwner && hasPermission(userRoleInfo.roles, PERMISSIONS.WRITE_STORY)
    const canWriteBlog = isOwner && hasPermission(userRoleInfo.roles, PERMISSIONS.WRITE_BLOG)
    const isStaffMember = isOwner && hasAnyRole(userRoleInfo.roles, STAFF_ROLES)

    return (
        <EditorialPageView transitionKey={user._id.toString()}>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
            {/* profile header banner */}
            <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-6 shadow-2xs">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                    {/* avatar and user summary */}
                    <div className="flex items-center gap-5">
                        {/* avatar display image or initials */}
                        <div className="h-20 w-20 rounded-full border border-border bg-surface-elevated overflow-hidden flex items-center justify-center shrink-0">
                            {user.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt={user.name}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <span className="font-serif text-2xl font-semibold text-accent">
                                    {user.name?.[0]?.toUpperCase() || "U"}
                                </span>
                            )}
                        </div>

                        {/* name, handle and role */}
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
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
                                Joined {formattedJoinDate} ·{" "}
                                <span className="font-mono text-foreground-secondary">
                                    {followSummary.followersCount} {followSummary.followersCount === 1 ? "follower" : "followers"}
                                </span>
                                {" · "}
                                <span className="font-mono text-foreground-secondary">
                                    {followSummary.followingCount} following
                                </span>
                            </p>
                        </div>
                    </div>

                    {/* follow button for visitors or workspace shortcuts for owner */}
                    {!isOwner ? (
                        <FollowButton
                            targetUserId={user._id.toString()}
                            authorName={user.name}
                            redirectPath={`/profile/${targetProfileHandle}`}
                            initialIsFollowing={followSummary.isFollowing}
                            initialFollowersCount={followSummary.followersCount}
                            isLoggedIn={isActiveViewer}
                            isSelf={false}
                            canFollow={canViewerFollow}
                        />
                    ) : (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {canViewerFollow && (
                                <Link
                                    href={ROUTES.FOLLOWING}
                                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    Following Feed
                                </Link>
                            )}
                            {canViewDashboard && (
                                <Link
                                    href={ROUTES.WRITER_DASHBOARD}
                                    className="rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                                >
                                    Writer Dashboard
                                </Link>
                            )}
                            {canWriteStory && (
                                <Link
                                    href={ROUTES.MY_STORIES}
                                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    My Stories
                                </Link>
                            )}
                            {canWriteBlog && (
                                <Link
                                    href={ROUTES.WRITE_BLOG}
                                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    Write Article
                                </Link>
                            )}
                            {isStaffMember && (
                                <Link
                                    href={ROUTES.ADMIN_ROOT}
                                    className="rounded-xl border border-brass/35 bg-brass-surface px-3 py-2 text-xs font-semibold text-brass hover:opacity-90 transition-opacity"
                                >
                                    Operations Hub
                                </Link>
                            )}
                            <Link
                                href={ROUTES.SETTINGS}
                                className="rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-foreground-secondary hover:text-foreground hover:bg-surface-hover transition-colors"
                            >
                                Edit Profile
                            </Link>
                        </div>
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
                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                        {user.socialLinks.website && (
                            <a
                                href={user.socialLinks.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                Website ↗
                            </a>
                        )}

                        {user.socialLinks.twitter && (
                            <a
                                href={`https://x.com/${user.socialLinks.twitter.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                X / Twitter ↗
                            </a>
                        )}

                        {user.socialLinks.github && (
                            <a
                                href={`https://github.com/${user.socialLinks.github}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                GitHub ↗
                            </a>
                        )}

                        {user.socialLinks.linkedin && (
                            <a
                                href={`https://linkedin.com/in/${user.socialLinks.linkedin}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                LinkedIn ↗
                            </a>
                        )}
                    </div>
                )}
            </div>

            {/* private purchased library visible only to profile owner */}
            {isOwner && ownerLibrary && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between border-t-2 border-foreground/85 pt-4">
                        <h2 className="font-serif text-2xl font-semibold text-foreground">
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

            {/* published content showcase */}
            <div className="space-y-8">
                <div className="flex items-center justify-between border-t-2 border-foreground/85 pt-4">
                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                        Publications ({totalPublications})
                    </h2>
                    <span className="text-xs text-muted">
                        Published stories &amp; essays
                    </span>
                </div>

                {totalPublications === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center space-y-2">
                        <p className="text-sm font-medium text-foreground">
                            No published works yet
                        </p>
                        <p className="text-xs text-muted max-w-sm mx-auto">
                            Serialized stories and community essays authored by {user.name} will appear here once published.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {authoredStories.length > 0 && (
                            <div className="space-y-4">
                                <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                                    Serialized Stories ({authoredStories.length})
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                    {authoredStories.map((story) => (
                                        <StoryCard
                                            key={story._id.toString()}
                                            story={story}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {authoredBlogs.length > 0 && (
                            <div className="space-y-4">
                                <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                                    Free Articles ({authoredBlogs.length})
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                    {authoredBlogs.map((blog) => (
                                        <BlogCard
                                            key={blog._id.toString()}
                                            blog={blog}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
            </div>
        </EditorialPageView>
    )
}
