/**
 * admin platform stories & featured picks — app/(admin)/admin/stories/page.jsx
 *
 * administrator portal to publish platform-owned originals and curate
 * writer stories as "platform picks" without changing their 70% revenue split.
 */

import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import User from "@/lib/db/models/user"
import { ROLES, requireRole } from "@/lib/auth/permissions"
import StoryCurationControls from "@/components/admin/story-curation-controls"

export const instant = false

export const metadata = {
    title: "Platform Stories & Picks",
    description: "publish platform originals and feature writer stories as platform picks.",
}

/**
 * admin story curation dashboard page.
 *
 * @param {Object} props — page props
 * @param {Promise<{ filter?: string }>} props.searchParams — async url search queries
 * @returns {Promise<JSX.Element>} admin curation view
 */
export default async function AdminStoriesPage({ searchParams }) {
    await requireRole([ROLES.CURATOR, ROLES.ADMIN])
    const resolvedParams = await searchParams
    const activeFilter = resolvedParams?.filter || "all"

    await connectToDatabase()

    const [
        totalCount,
        featuredCount,
        platformCount,
        writerCount,
    ] = await Promise.all([
        Story.countDocuments({}),
        Story.countDocuments({ isFeatured: true }),
        Story.countDocuments({ isPlatformStory: true }),
        Story.countDocuments({ isPlatformStory: false }),
    ])

    const query = {}
    if (activeFilter === "picks") {
        query.isFeatured = true
    } else if (activeFilter === "platform") {
        query.isPlatformStory = true
    } else if (activeFilter === "writers") {
        query.isPlatformStory = false
    }

    const stories = await Story.find(query)
        .populate("author", "name username email")
        .sort({ isFeatured: -1, updatedAt: -1 })
        .limit(60)
        .lean()

    const tabs = [
        {
            id: "all",
            label: "All Stories",
            count: totalCount,
        },
        {
            id: "picks",
            label: "Platform Picks",
            count: featuredCount,
        },
        {
            id: "platform",
            label: "Platform Originals",
            count: platformCount,
        },
        {
            id: "writers",
            label: "Writer Stories",
            count: writerCount,
        },
    ]

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* header with create platform story action */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                        Curation Desk
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        Platform Stories &amp; Featured Picks
                    </h1>
                    <p className="text-xs text-muted max-w-2xl">
                        Publish StoryBlogs Originals (100% platform revenue, subscription preview only) or promote writer stories as Platform Picks.
                    </p>
                </div>

                <Link
                    href="/write/stories"
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors self-start sm:self-auto shadow-xs"
                >
                    + Publish Platform Story
                </Link>
            </div>

            {/* summary metric cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Total Stories
                    </span>
                    <p className="text-2xl font-bold text-foreground">
                        {totalCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Platform Picks
                    </span>
                    <p className="text-2xl font-bold text-accent">
                        {featuredCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Platform Originals
                    </span>
                    <p className="text-2xl font-bold text-warning">
                        {platformCount}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
                    <span className="text-xs font-medium text-muted">
                        Writer Stories (70/30)
                    </span>
                    <p className="text-2xl font-bold text-success">
                        {writerCount}
                    </p>
                </div>
            </div>

            {/* filter tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
                {tabs.map((tab) => {
                    const isActive = activeFilter === tab.id
                    return (
                        <Link
                            key={tab.id}
                            href={`/admin/stories?filter=${tab.id}`}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                isActive
                                    ? "bg-accent text-accent-foreground"
                                    : "text-muted hover:text-foreground hover:bg-surface"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                isActive
                                    ? "bg-white/20 text-white"
                                    : "bg-surface-hover text-muted"
                            }`}>
                                {tab.count}
                            </span>
                        </Link>
                    )
                })}
            </div>

            {/* curation story list */}
            {stories.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No stories found for this filter
                    </p>
                    <p className="text-xs text-muted">
                        Publish a platform original or wait for writers to release stories.
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                    {stories.map((story) => {
                        const storyId = story._id.toString()
                        return (
                            <div
                                key={storyId}
                                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-hover/50 transition-colors"
                            >
                                <div className="space-y-1.5 max-w-2xl">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-border bg-surface-hover text-muted uppercase">
                                            {story.status}
                                        </span>

                                        {story.isPlatformStory ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-warning/30 bg-warning/10 text-warning uppercase">
                                                Platform Original • 100% Revenue
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-border bg-surface text-muted uppercase">
                                                Writer • 70/30 Split
                                            </span>
                                        )}

                                        {story.isFeatured && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-accent/30 bg-accent/10 text-accent uppercase">
                                                ★ Platform Pick
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-base font-semibold text-foreground line-clamp-1">
                                        {story.title}
                                    </h3>

                                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                                        <span>by {story.author?.name || "Platform Team"}</span>
                                        <span>•</span>
                                        <span>{story.chaptersCount || 0} chapters</span>
                                        <span>•</span>
                                        <span>{story.viewsCount || 0} views</span>
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                                    <StoryCurationControls
                                        storyId={storyId}
                                        initialFeatured={story.isFeatured}
                                        initialPlatformStory={story.isPlatformStory}
                                    />

                                    {story.status === "published" && (
                                        <Link
                                            href={`/story/${story.slug}`}
                                            className="text-xs font-medium text-accent hover:text-accent-hover px-2"
                                        >
                                            View ↗
                                        </Link>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
