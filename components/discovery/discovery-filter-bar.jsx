/**
 * discovery search & taxonomy filter bar — components/discovery/discovery-filter-bar.jsx
 *
 * pure server-renderable GET search toolbar shared by /stories and /blogs.
 * preserves active sort, segment, and genre/tag parameters via query strings.
 */

import Link from "next/link"

/**
 * builds a query string url merging current discovery params with overrides.
 *
 * @param {string} basePath — route path ("/stories" or "/blogs")
 * @param {Object} params — key/value map to serialize
 * @returns {string} clean url with query params
 */
export function buildDiscoveryUrl(basePath, params) {
    const searchParams = new URLSearchParams()

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && String(value).trim() !== "" && value !== "all" && !(key === "page" && Number(value) <= 1)) {
            searchParams.set(key, String(value))
        }
    }

    const encoded = searchParams.toString()
    return encoded ? `${basePath}?${encoded}` : basePath
}

/**
 * reusable search, segment, sort, and taxonomy pill filter toolbar.
 *
 * @param {Object} props — component props
 * @param {string} props.basePath — target route ("/stories" or "/blogs")
 * @param {string} [props.searchQuery=""] — active search string
 * @param {string} [props.searchPlaceholder="Search..."] — input placeholder
 * @param {string} [props.sortValue="latest"] — current sort ("latest" | "popular")
 * @param {string} [props.taxonomyKey="genre"] — query key ("genre" or "tag")
 * @param {string} [props.selectedTaxonomy=""] — active genre or tag
 * @param {Array<{ name: string, count: number }>} [props.taxonomyItems=[]] — available genres or tags
 * @param {Array<{ id: string, label: string }>} [props.segmentTabs=[]] — optional spotlight segment tabs
 * @param {string} [props.activeSegment="all"] — active segment filter id
 * @param {string} [props.taxonomyPrefix=""] — prefix printed on taxonomy pills (e.g. "#")
 * @returns {JSX.Element} discovery filter toolbar
 */
export default function DiscoveryFilterBar({
    basePath,
    searchQuery = "",
    searchPlaceholder = "Search by title or topic...",
    sortValue = "latest",
    taxonomyKey = "genre",
    selectedTaxonomy = "",
    taxonomyItems = [],
    segmentTabs = [],
    activeSegment = "all",
    taxonomyPrefix = "",
}) {
    const hasActiveFilters = Boolean(
        searchQuery ||
        selectedTaxonomy ||
        (activeSegment && activeSegment !== "all") ||
        sortValue !== "latest"
    )

    return (
        <div className="space-y-4">
            {/* search & sort form preserving active taxonomy and segment */}
            <form
                action={basePath}
                method="GET"
                className="rounded-xl border border-border bg-surface p-3.5 flex flex-col sm:flex-row gap-2.5 shadow-2xs"
            >
                {selectedTaxonomy && (
                    <input
                        type="hidden"
                        name={taxonomyKey}
                        value={selectedTaxonomy}
                    />
                )}
                {activeSegment && activeSegment !== "all" && (
                    <input
                        type="hidden"
                        name="filter"
                        value={activeSegment}
                    />
                )}

                <div className="relative flex-1 flex items-center">
                    <svg
                        className="h-4 w-4 text-muted absolute left-3 pointer-events-none"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.8}
                    >
                        <circle
                            cx="11"
                            cy="11"
                            r="7"
                        />
                        <path
                            strokeLinecap="round"
                            d="M20 20l-3.5-3.5"
                        />
                    </svg>
                    <input
                        type="search"
                        name="q"
                        defaultValue={searchQuery}
                        placeholder={searchPlaceholder}
                        className="w-full rounded-lg border border-border bg-background pl-9 pr-3.5 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                    />
                </div>

                <select
                    name="sort"
                    defaultValue={sortValue}
                    aria-label="Sort order"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none transition-colors"
                >
                    <option value="latest">Newest First</option>
                    <option value="popular">Most Read</option>
                </select>

                <div className="flex items-center gap-2">
                    <button
                        type="submit"
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer"
                    >
                        Filter
                    </button>

                    {hasActiveFilters && (
                        <Link
                            href={basePath}
                            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                        >
                            Reset
                        </Link>
                    )}
                </div>
            </form>

            {/* optional editorial filter tabs for story segments */}
            {segmentTabs.length > 0 && (
                <div className="flex flex-wrap items-center border-b border-border gap-x-5 gap-y-2">
                    {segmentTabs.map((tab) => {
                        const isActive = activeSegment === tab.id
                        const tabHref = buildDiscoveryUrl(basePath, {
                            q: searchQuery,
                            sort: sortValue,
                            [taxonomyKey]: selectedTaxonomy,
                            filter: tab.id,
                        })

                        return (
                            <Link
                                key={tab.id}
                                href={tabHref}
                                className={`pb-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                                    isActive
                                        ? "border-accent text-accent font-semibold"
                                        : "border-transparent text-muted hover:text-foreground"
                                }`}
                            >
                                {tab.label}
                            </Link>
                        )
                    })}
                </div>
            )}

            {/* genre or tag quick filter pills */}
            {taxonomyItems.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <Link
                        href={buildDiscoveryUrl(basePath, {
                            q: searchQuery,
                            sort: sortValue,
                            filter: activeSegment,
                        })}
                        className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                            !selectedTaxonomy
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-surface text-muted hover:text-foreground"
                        }`}
                    >
                        All {taxonomyKey === "tag" ? "Tags" : "Genres"}
                    </Link>

                    {taxonomyItems.map((item) => {
                        const isSelected = selectedTaxonomy.toLowerCase() === item.name.toLowerCase()
                        const pillHref = buildDiscoveryUrl(basePath, {
                            q: searchQuery,
                            sort: sortValue,
                            filter: activeSegment,
                            [taxonomyKey]: isSelected ? "" : item.name,
                        })

                        return (
                            <Link
                                key={item.name}
                                href={pillHref}
                                className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                                    isSelected
                                        ? "border-accent bg-accent/10 text-accent font-semibold"
                                        : "border-border bg-surface text-muted hover:text-foreground hover:border-border-hover"
                                }`}
                            >
                                {taxonomyPrefix}{item.name} <span className="opacity-70">({item.count})</span>
                            </Link>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
