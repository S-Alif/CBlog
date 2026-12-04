/**
 * admin seo & opengraph manager — app/(admin)/admin/seo/page.jsx
 *
 * operations console for managing platform-level page meta titles,
 * meta descriptions, uploaded og branding banners, and indexing rules.
 */

import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS } from "@/lib/constants/roles"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { getMergedPlatformSeoList } from "@/lib/seo/metadata"
import SeoPageForm from "@/components/admin/seo-page-form"

export const instant = false

export const metadata = {
    title: "SEO & OpenGraph Management",
    description: "manage search engine titles, descriptions, canonicals, and platform og images.",
}

/**
 * platform seo console view component.
 *
 * @returns {Promise<JSX.Element>} seo console view
 */
export default async function AdminSeoPage() {
    await requirePermission(PERMISSIONS.MANAGE_PLATFORM_SEO)
    const seoPages = await getMergedPlatformSeoList()

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* header summary */}
            <div className="space-y-1.5 border-t-2 border-foreground/85 pt-4 pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                    Search &amp; Social Cards
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                    Platform SEO &amp; OpenGraph
                </h1>
                <p className="text-xs text-muted max-w-2xl leading-relaxed">
                    Configure per-page titles, descriptions, indexing rules, and uploaded OpenGraph branding banners.
                    Blog posts and serialized stories inherit the Homepage banner automatically when authors leave their share image blank.
                </p>
            </div>

            {/* editable platform route forms */}
            <div className="space-y-6">
                {seoPages.map((pageSeo) => (
                    <SeoPageForm
                        key={pageSeo.routePath}
                        pageSeo={pageSeo}
                        appUrl={PUBLIC_ENV.APP_URL}
                    />
                ))}
            </div>
        </div>
    )
}
