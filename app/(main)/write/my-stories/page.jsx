/**
 * author stories dashboard — app/(main)/write/my-stories/page.jsx
 *
 * displays all serialized stories created by the authenticated writer.
 * shows publication status, chapter count, free preview status, and manage links.
 */

import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { deleteStoryAction } from "@/lib/actions/story/delete-story-action"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "My Stories",
    description: "manage your serialized fiction novels and chapter releases.",
}

/**
 * author stories dashboard screen.
 *
 * @returns {Promise<JSX.Element>} author stories list
 */
export default async function MyStoriesPage() {
    const session = await requirePermission(PERMISSIONS.WRITE_STORY)

    await connectToDatabase()
    const stories = await Story.find({ author: session.userId }).sort({ updatedAt: -1 })

    /* status badge styling lookup */
    const statusStyles = {
        draft: "bg-surface border-border text-muted",
        published: "bg-success/10 text-success border-success/20",
        archived: "bg-surface-hover border-border text-muted",
    }

    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* dashboard header bar */}
            <StudioPageHeader
                eyebrow="Fiction Catalog"
                eyebrowTone="brass"
                title="My Serialized Stories"
                description="Publish episodic fiction, manage encrypted chapters, and earn 70% from readers."
                secondaryAction={{
                    href: ROUTES.WRITER_DASHBOARD,
                    label: "Dashboard",
                }}
                primaryAction={{
                    href: ROUTES.WRITE_STORY,
                    label: "+ New Story",
                }}
            />

            {/* stories list container */}
            {stories.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-3">
                    <p className="text-sm font-medium text-foreground">
                        You have not published any stories yet
                    </p>
                    <p className="text-xs text-muted max-w-sm mx-auto">
                        Stories are serialized chapter-by-chapter and encrypted at rest to safeguard your intellectual property.
                    </p>
                    <Link
                        href="/write/stories"
                        className="inline-block mt-2 text-xs font-medium text-accent hover:text-accent-hover"
                    >
                        Create your first story →
                    </Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {stories.map((story) => {
                        const badgeClass = statusStyles[story.status] || statusStyles.draft

                        return (
                            <div
                                key={story._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 space-y-3 hover:border-border-hover transition-colors"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    {/* story title and badges */}
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="font-serif text-lg font-semibold text-foreground">
                                                {story.title}
                                            </h2>

                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase tracking-wider ${badgeClass}`}>
                                                {story.status}
                                            </span>

                                            {story.isFreePreview && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border bg-accent/10 text-accent border-accent/20 uppercase tracking-wider">
                                                    Free Preview
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-xs text-muted">
                                            {story.chaptersCount} {story.chaptersCount === 1 ? "chapter" : "chapters"} • {story.viewsCount} views • Last updated {new Date(story.updatedAt).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}
                                        </p>
                                    </div>

                                    {/* action shortcuts */}
                                    <div className="flex items-center gap-3 pt-2 sm:pt-0">
                                        {story.status === "published" && (
                                            <Link
                                                href={`/story/${story.slug}`}
                                                className="text-xs text-accent hover:text-accent-hover"
                                            >
                                                View Public
                                            </Link>
                                        )}

                                        <Link
                                            href={`/write/stories/${story._id.toString()}`}
                                            className="rounded-lg bg-surface-hover px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-border transition-colors"
                                        >
                                            Manage Chapters ({story.chaptersCount})
                                        </Link>

                                        <form action={deleteStoryAction}>
                                            <input
                                                type="hidden"
                                                name="storyId"
                                                value={story._id.toString()}
                                            />
                                            <button
                                                type="submit"
                                                className="text-xs text-destructive hover:text-destructive-hover"
                                            >
                                                Delete
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                {story.synopsis && (
                                    <p className="text-xs text-foreground-secondary line-clamp-2">
                                        {story.synopsis}
                                    </p>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
            </div>
        </EditorialPageView>
    )
}
