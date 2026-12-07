/**
 * personalized following feed page — app/(main)/following/page.jsx
 *
 * curated reading stream displaying recent serialized stories and free essays
 * published by authors the signed-in reader follows, plus writer suggestions.
 */

import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getPersonalizedFollowingFeed } from "@/lib/follow/queries"
import StoryCard from "@/components/discovery/story-card"
import BlogCard from "@/components/discovery/blog-card"
import FollowButton from "@/components/follow/follow-button"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Following Feed",
    description: "latest serialized stories and free essays from authors you follow.",
    robots: {
        index: false,
        follow: false,
    },
}

const FEED_TYPE_TABS = [
    {
        id: "all",
        label: "All Releases",
    },
    {
        id: "stories",
        label: "Stories Only",
    },
    {
        id: "blogs",
        label: "Blogs Only",
    },
]

const FEED_SORT_OPTIONS = [
    {
        id: "latest",
        label: "Latest Published",
    },
    {
        id: "popular",
        label: "Most Read",
    },
]

/**
 * builds query URL preserving selected feed filter and sort.
 *
 * @param {Object} params — url filter fields
 * @returns {string} target href path
 */
function buildFollowingHref({ type, sort }) {
    const search = new URLSearchParams()

    if (type && type !== "all") search.set("type", type)
    if (sort && sort !== "latest") search.set("sort", sort)

    const queryText = search.toString()
    return queryText ? `${ROUTES.FOLLOWING}?${queryText}` : ROUTES.FOLLOWING
}

/**
 * loads personalized followed-writers feed inside suspense boundary.
 *
 * @param {Object} props — loader props
 * @param {Promise<{ type?: string, sort?: string }>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} rendered feed sections
 */
async function FollowingFeedContent({ searchParams }) {
    await connection()

    const session = await requirePermission(PERMISSIONS.FOLLOW_WRITER)
    const resolvedParams = await searchParams
    const activeType = FEED_TYPE_TABS.some((tab) => tab.id === resolvedParams?.type)
        ? resolvedParams.type
        : "all"
    const activeSort = resolvedParams?.sort === "popular" ? "popular" : "latest"

    const feedData = await getPersonalizedFollowingFeed({
        userId: session.userId,
        typeFilter: activeType,
        sort: activeSort,
    })

    const hasFollowedWriters = feedData.followedWriters.length > 0

    return (
        <div className="space-y-10">
            {/* followed authors strip */}
            {hasFollowedWriters && (
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                            Writers You Follow ({feedData.followedWriters.length})
                        </h2>
                        <Link
                            href={ROUTES.STORIES}
                            className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                        >
                            Find More Authors →
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {feedData.followedWriters.map((writer) => (
                            <div
                                key={writer.id}
                                className="rounded-xl border border-border bg-surface p-4 flex items-center justify-between gap-3"
                            >
                                <Link
                                    href={writer.profileHref}
                                    className="flex items-center gap-3 min-w-0 group"
                                >
                                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-elevated font-serif text-sm font-bold text-accent shrink-0">
                                        {writer.name?.[0]?.toUpperCase() || "W"}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors truncate">
                                            {writer.name}
                                        </p>
                                        <p className="text-[11px] text-muted truncate">
                                            {writer.username ? `@${writer.username}` : writer.roleLabel}
                                        </p>
                                    </div>
                                </Link>

                                <FollowButton
                                    targetUserId={writer.id}
                                    authorName={writer.name}
                                    redirectPath={ROUTES.FOLLOWING}
                                    initialIsFollowing={true}
                                    initialFollowersCount={writer.followersCount}
                                    isLoggedIn={true}
                                    isSelf={false}
                                    canFollow={true}
                                    variant="compact"
                                />
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* personalized release stream */}
            {hasFollowedWriters ? (
                <section className="border-t-2 border-foreground/85 pt-5 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        {/* type filter tabs */}
                        <div className="flex flex-wrap items-center gap-2">
                            {FEED_TYPE_TABS.map((tab) => {
                                const isActive = activeType === tab.id
                                return (
                                    <Link
                                        key={tab.id}
                                        href={buildFollowingHref({
                                            type: tab.id,
                                            sort: activeSort,
                                        })}
                                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                            isActive
                                                ? "border-accent/40 bg-accent/10 text-accent font-semibold"
                                                : "border-border bg-surface text-muted hover:text-foreground"
                                        }`}
                                    >
                                        {tab.label}
                                    </Link>
                                )
                            })}
                        </div>

                        {/* sort switcher */}
                        <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-muted mr-1">Sort:</span>
                            {FEED_SORT_OPTIONS.map((option) => {
                                const isSelected = activeSort === option.id
                                return (
                                    <Link
                                        key={option.id}
                                        href={buildFollowingHref({
                                            type: activeType,
                                            sort: option.id,
                                        })}
                                        className={`rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                                            isSelected
                                                ? "border-foreground/30 bg-surface-elevated text-foreground font-semibold"
                                                : "border-border bg-surface text-muted hover:text-foreground"
                                        }`}
                                    >
                                        {option.label}
                                    </Link>
                                )
                            })}
                        </div>
                    </div>

                    {feedData.feedItems.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center space-y-2">
                            <p className="text-sm font-medium text-foreground">
                                No matching releases yet
                            </p>
                            <p className="text-xs text-muted max-w-md mx-auto">
                                The writers you follow have not published items in this category yet.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
                            {feedData.feedItems.map((entry) =>
                                entry.feedType === "story" ? (
                                    <StoryCard
                                        key={entry.id}
                                        story={entry.item}
                                    />
                                ) : (
                                    <BlogCard
                                        key={entry.id}
                                        blog={entry.item}
                                    />
                                )
                            )}
                        </div>
                    )}
                </section>
            ) : (
                <section className="rounded-2xl border border-dashed border-border bg-surface p-8 sm:p-10 text-center space-y-4">
                    <div className="space-y-1.5">
                        <h2 className="font-serif text-2xl font-semibold text-foreground">
                            Build Your Reading Stream
                        </h2>
                        <p className="text-xs sm:text-sm text-muted max-w-lg mx-auto leading-relaxed">
                            Follow favorite fiction authors and essayists to gather all of their new stories and articles in one place.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <Link
                            href={ROUTES.STORIES}
                            className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors"
                        >
                            Explore Serialized Stories →
                        </Link>
                        <Link
                            href={ROUTES.BLOGS}
                            className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Browse Free Blogs
                        </Link>
                    </div>
                </section>
            )}

            {/* suggested authors to discover & follow */}
            {feedData.suggestedWriters.length > 0 && (
                <section className="border-t-2 border-foreground/85 pt-5 space-y-5">
                    <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                            Recommended Voices
                        </span>
                        <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                            Writers to Follow
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                        {feedData.suggestedWriters.map((writer) => (
                            <div
                                key={writer.id}
                                className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <Link
                                            href={writer.profileHref}
                                            className="flex items-center gap-3 min-w-0 group"
                                        >
                                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-elevated font-serif text-base font-bold text-accent shrink-0">
                                                {writer.name?.[0]?.toUpperCase() || "W"}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-serif text-base font-semibold text-foreground group-hover:text-accent transition-colors truncate">
                                                    {writer.name}
                                                </p>
                                                <p className="text-[11px] text-muted truncate">
                                                    {writer.publishedCount} published · {writer.followersCount} followers
                                                </p>
                                            </div>
                                        </Link>

                                        <FollowButton
                                            targetUserId={writer.id}
                                            authorName={writer.name}
                                            redirectPath={ROUTES.FOLLOWING}
                                            initialIsFollowing={false}
                                            initialFollowersCount={writer.followersCount}
                                            isLoggedIn={true}
                                            isSelf={false}
                                            canFollow={true}
                                            variant="compact"
                                        />
                                    </div>

                                    {writer.bio && (
                                        <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                                            {writer.bio}
                                        </p>
                                    )}
                                </div>

                                <Link
                                    href={writer.profileHref}
                                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                                >
                                    View Portfolio →
                                </Link>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    )
}

/**
 * personalized following feed entrypoint wrapped in editorial view transitions and suspense.
 *
 * @param {Object} props — page props
 * @param {Promise<{ type?: string, sort?: string }>} props.searchParams — async url query parameters
 * @returns {JSX.Element} personalized following feed view
 */
export default function FollowingPage({ searchParams }) {
    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
                {/* feed header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
                    <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Personalized Stream
                        </span>
                        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Following Feed
                        </h1>
                        <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                            Fresh serialized stories and community essays from the writers you follow across StoryBlogs.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                            href={ROUTES.STORIES}
                            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Browse Catalog
                        </Link>
                    </div>
                </div>

                <Suspense
                    fallback={
                        <div className="py-12 text-center text-sm text-muted">
                            Loading your personalized reading feed...
                        </div>
                    }
                >
                    <FollowingFeedContent searchParams={searchParams} />
                </Suspense>
            </div>
        </EditorialPageView>
    )
}
