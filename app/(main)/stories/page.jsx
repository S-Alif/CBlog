/**
 * serialized stories discovery catalog — app/(main)/stories/page.jsx
 *
 * browsable public directory for published serialized fiction stories.
 * supports keyword search, genre pills, curation segment tabs, sorting, and pagination.
 */

import { Suspense } from "react"
import Link from "next/link"
import { browseStories } from "@/lib/discovery/queries"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"
import StoryCard from "@/components/discovery/story-card"
import DiscoveryFilterBar from "@/components/discovery/discovery-filter-bar"
import PaginationBar from "@/components/discovery/pagination-bar"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

const STORY_SEGMENT_TABS = [
    {
        id: "all",
        label: "All Stories",
    },
    {
        id: "featured",
        label: "Platform Picks",
    },
    {
        id: "originals",
        label: "StoryBlogs Originals",
    },
    {
        id: "free-preview",
        label: "Free Ch. 1 Preview",
    },
]

/**
 * loads admin-configured seo metadata for the stories discovery page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.STORIES)
}

/**
 * executes filtered story discovery queries inside a suspense boundary.
 *
 * @param {Object} props — inner props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} rendered story catalog
 */
async function StoriesCatalogContent({ searchParams }) {
    const resolved = await searchParams
    const q = typeof resolved?.q === "string" ? resolved.q.trim() : ""
    const genre = typeof resolved?.genre === "string" ? resolved.genre.trim() : ""
    const filter = typeof resolved?.filter === "string" ? resolved.filter : "all"
    const sort = resolved?.sort === "popular" ? "popular" : "latest"
    const page = resolved?.page || 1

    const {
        stories,
        totalCount,
        totalPages,
        currentPage,
        genres,
    } = await browseStories({
        q,
        genre,
        filter,
        sort,
        page,
    })

    return (
        <div className="space-y-8">
            {/* interactive filter bar */}
            <DiscoveryFilterBar
                basePath={ROUTES.STORIES}
                searchQuery={q}
                searchPlaceholder="Search serialized stories by title, synopsis, or genre..."
                sortValue={sort}
                taxonomyKey="genre"
                selectedTaxonomy={genre}
                taxonomyItems={genres}
                segmentTabs={STORY_SEGMENT_TABS}
                activeSegment={filter}
            />

            {/* active result count & cross-link when searching */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                    Showing {stories.length} of {totalCount} published {totalCount === 1 ? "story" : "stories"}
                    {genre ? ` in ${genre}` : ""}
                    {q ? ` matching "${q}"` : ""}
                </span>

                {q && (
                    <Link
                        href={`${ROUTES.BLOGS}?q=${encodeURIComponent(q)}`}
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Search free blogs for &ldquo;{q}&rdquo; →
                    </Link>
                )}
            </div>

            {/* filtered story cards grid */}
            {stories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No stories matched your filters
                    </p>
                    <p className="text-xs text-muted">
                        Try clearing a genre or searching with broader keywords.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
                    {stories.map((story) => (
                        <StoryCard
                            key={story._id.toString()}
                            story={story}
                        />
                    ))}
                </div>
            )}

            {/* pagination bar */}
            <PaginationBar
                basePath={ROUTES.STORIES}
                queryParams={{
                    q,
                    genre,
                    filter,
                    sort,
                }}
                currentPage={currentPage}
                totalPages={totalPages}
            />
        </div>
    )
}

/**
 * serialized stories catalog route view.
 *
 * @param {Object} props — route props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {JSX.Element} catalog page wrapper
 */
export default function StoriesDiscoveryPage({ searchParams }) {
    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* page title header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-t-2 border-foreground/85 pt-5 pb-2">
                <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Fiction Catalog
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                        Serialized Stories
                    </h1>
                    <p className="text-sm text-muted max-w-2xl">
                        Explore multi-chapter fiction, StoryBlogs Originals, featured writer picks, and free Chapter 1 previews.
                    </p>
                </div>

                <Link
                    href={ROUTES.SUBSCRIBE}
                    className="shrink-0 rounded-lg border border-brass/35 bg-brass-surface px-4 py-2 text-xs font-semibold text-brass hover:opacity-90 transition-opacity"
                >
                    Unlock 3 Stories/mo ($3.99) →
                </Link>
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-muted">
                        Loading stories catalog...
                    </div>
                }
            >
                <StoriesCatalogContent searchParams={searchParams} />
            </Suspense>
            </div>
        </EditorialPageView>
    )
}
