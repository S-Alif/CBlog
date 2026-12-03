/**
 * discovery pagination bar — components/discovery/pagination-bar.jsx
 *
 * renders previous/next navigation links for paginated catalog routes.
 */

import Link from "next/link"
import { buildDiscoveryUrl } from "@/components/discovery/discovery-filter-bar"

/**
 * renders page index status and previous/next pagination links.
 *
 * @param {Object} props — component props
 * @param {string} props.basePath — route base path
 * @param {Object} props.queryParams — preserved active query parameters
 * @param {number} props.currentPage — active 1-based page number
 * @param {number} props.totalPages — total pages available
 * @returns {JSX.Element|null} pagination bar or null when single page
 */
export default function PaginationBar({
    basePath,
    queryParams,
    currentPage,
    totalPages,
}) {
    if (totalPages <= 1) {
        return null
    }

    const previousHref = buildDiscoveryUrl(basePath, {
        ...queryParams,
        page: currentPage - 1,
    })
    const nextHref = buildDiscoveryUrl(basePath, {
        ...queryParams,
        page: currentPage + 1,
    })

    return (
        <nav
            aria-label="Catalog pagination"
            className="flex items-center justify-between pt-4 border-t border-border text-xs"
        >
            {currentPage > 1 ? (
                <Link
                    href={previousHref}
                    className="rounded-lg border border-border bg-surface px-4 py-2 font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    ← Previous
                </Link>
            ) : (
                <span className="rounded-lg border border-border/50 px-4 py-2 text-muted opacity-50">
                    ← Previous
                </span>
            )}

            <span className="text-muted">
                Page {currentPage} of {totalPages}
            </span>

            {currentPage < totalPages ? (
                <Link
                    href={nextHref}
                    className="rounded-lg border border-border bg-surface px-4 py-2 font-medium text-foreground hover:bg-surface-hover transition-colors"
                >
                    Next →
                </Link>
            ) : (
                <span className="rounded-lg border border-border/50 px-4 py-2 text-muted opacity-50">
                    Next →
                </span>
            )}
        </nav>
    )
}
