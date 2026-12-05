/**
 * free blogs & essays discovery catalog — app/(main)/blogs/page.jsx
 *
 * browsable public archive for all community-moderated free blog articles.
 * supports keyword search, topic tag pills, popularity/date sorting, and pagination.
 */

import { Suspense } from "react"
import Link from "next/link"
import { browseBlogs } from "@/lib/discovery/queries"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"
import BlogCard from "@/components/discovery/blog-card"
import DiscoveryFilterBar from "@/components/discovery/discovery-filter-bar"
import PaginationBar from "@/components/discovery/pagination-bar"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

/**
 * loads admin-configured seo metadata for the blogs discovery page.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.BLOGS)
}

/**
 * executes filtered blog discovery queries inside a suspense boundary.
 *
 * @param {Object} props — inner props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {Promise<JSX.Element>} rendered blog archive
 */
async function BlogsCatalogContent({ searchParams }) {
    const resolved = await searchParams
    const q = typeof resolved?.q === "string" ? resolved.q.trim() : ""
    const tag = typeof resolved?.tag === "string" ? resolved.tag.trim() : ""
    const sort = resolved?.sort === "popular" ? "popular" : "latest"
    const page = resolved?.page || 1

    const {
        blogs,
        totalCount,
        totalPages,
        currentPage,
        tags,
    } = await browseBlogs({
        q,
        tag,
        sort,
        page,
    })

    return (
        <div className="space-y-8">
            {/* search & tag filter bar */}
            <DiscoveryFilterBar
                basePath={ROUTES.BLOGS}
                searchQuery={q}
                searchPlaceholder="Search free articles by title, excerpt, or #tag..."
                sortValue={sort}
                taxonomyKey="tag"
                selectedTaxonomy={tag}
                taxonomyItems={tags}
                taxonomyPrefix="#"
            />

            {/* active result count & cross-link when searching */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                    Showing {blogs.length} of {totalCount} published {totalCount === 1 ? "article" : "articles"}
                    {tag ? ` tagged #${tag}` : ""}
                    {q ? ` matching "${q}"` : ""}
                </span>

                {q && (
                    <Link
                        href={`${ROUTES.STORIES}?q=${encodeURIComponent(q)}`}
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Search serialized stories for &ldquo;{q}&rdquo; →
                    </Link>
                )}
            </div>

            {/* filtered blog cards grid */}
            {blogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center space-y-2">
                    <p className="text-sm font-medium text-foreground">
                        No articles matched your filters
                    </p>
                    <p className="text-xs text-muted">
                        Try selecting another topic tag or clearing your search query.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
                    {blogs.map((blog) => (
                        <BlogCard
                            key={blog._id.toString()}
                            blog={blog}
                        />
                    ))}
                </div>
            )}

            {/* pagination bar */}
            <PaginationBar
                basePath={ROUTES.BLOGS}
                queryParams={{
                    q,
                    tag,
                    sort,
                }}
                currentPage={currentPage}
                totalPages={totalPages}
            />
        </div>
    )
}

/**
 * free blogs & essays archive route view.
 *
 * @param {Object} props — route props
 * @param {Promise<Object>} props.searchParams — async url query parameters
 * @returns {JSX.Element} archive page wrapper
 */
export default function BlogsDiscoveryPage({ searchParams }) {
    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* page title header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-t-2 border-foreground/85 pt-5 pb-2">
                <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Editorial Archive
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                        Blogs &amp; Essays
                    </h1>
                    <p className="text-sm text-muted max-w-2xl">
                        Free articles reviewed for quality, spanning craft guides, worldbuilding notes, and engineering perspectives.
                    </p>
                </div>

                <Link
                    href={ROUTES.WRITE_BLOG}
                    className="shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                    Write an Article →
                </Link>
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-muted">
                        Loading articles archive...
                    </div>
                }
            >
                <BlogsCatalogContent searchParams={searchParams} />
            </Suspense>
            </div>
        </EditorialPageView>
    )
}
