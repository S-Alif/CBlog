/**
 * admin seo editor card — components/admin/seo-page-form.jsx
 *
 * interactive per-page metadata form allowing curators and administrators
 * to update title, description, canonical override, search indexing flags,
 * and uploaded platform opengraph banner images.
 */

"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { SEO_IMAGE_UPLOAD } from "@/lib/constants/content"
import { SEO_DEFAULTS } from "@/lib/constants/seo"
import { upsertPageSeoSchema } from "@/lib/seo/validation"
import { upsertPageSeoAction } from "@/lib/actions/admin/upsert-page-seo-action"

/**
 * form editor for configuring seo and opengraph settings of one platform route.
 *
 * @param {Object} props — component props
 * @param {Object} props.pageSeo — merged route metadata object
 * @param {string} props.appUrl — canonical site base url
 * @returns {JSX.Element} page seo configuration card
 */
export default function SeoPageForm({
    pageSeo,
    appUrl,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [titleValue, setTitleValue] = useState(pageSeo.title)
    const [descriptionValue, setDescriptionValue] = useState(pageSeo.description)
    const [ogImageUrl, setOgImageUrl] = useState(pageSeo.ogImage || "")
    const [canonicalUrl, setCanonicalUrl] = useState(pageSeo.canonicalUrl || "")
    const [noIndex, setNoIndex] = useState(Boolean(pageSeo.noIndex))
    const [clearOgImage, setClearOgImage] = useState(false)
    const [selectedFileName, setSelectedFileName] = useState("")
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    const cleanBaseUrl = appUrl.replace(/\/$/, "")
    const resolvedCanonicalPreview = canonicalUrl
        ? canonicalUrl.startsWith("http")
            ? canonicalUrl
            : `${cleanBaseUrl}${canonicalUrl}`
        : `${cleanBaseUrl}${pageSeo.routePath === "/" ? "" : pageSeo.routePath}`

    /**
     * validates optional uploaded file and form inputs before calling server action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = upsertPageSeoSchema.safeParse({
            routePath: pageSeo.routePath,
            title: formData.get("title"),
            description: formData.get("description"),
            ogImageUrl: formData.get("ogImageUrl") || "",
            canonicalUrl: formData.get("canonicalUrl") || "",
            clearOgImage: formData.get("clearOgImage") === "on",
            noIndex: formData.get("noIndex") === "on",
        })

        const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors
        const ogImageFile = formData.get("ogImageFile")

        if (ogImageFile && typeof ogImageFile === "object" && ogImageFile.size > 0) {
            if (!SEO_IMAGE_UPLOAD.ALLOWED_MIME_TYPES.includes(ogImageFile.type)) {
                errors.ogImageFile = ["only jpeg, png, and webp images are allowed"]
            } else if (ogImageFile.size > SEO_IMAGE_UPLOAD.MAX_FILE_SIZE_BYTES) {
                errors.ogImageFile = ["image size cannot exceed 5mb"]
            }
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await upsertPageSeoAction(formData)

            if (response) {
                setServerState(response)

                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                    return
                }

                if (response.success) {
                    const updatedImage = response.data?.ogImage || ""
                    setOgImageUrl(updatedImage)
                    setClearOgImage(false)
                    setSelectedFileName("")
                    router.refresh()
                }
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-xl border border-border bg-surface p-6 space-y-5"
        >
            <input
                type="hidden"
                name="routePath"
                value={pageSeo.routePath}
            />

            {/* route heading & status */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-bold text-foreground">
                            {pageSeo.label}
                        </h2>
                        <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[11px] border border-border bg-background text-muted">
                            {pageSeo.routePath}
                        </span>
                        {pageSeo.hasCustomOverride && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-accent/30 bg-accent/10 text-accent">
                                Customized
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-muted">
                        {pageSeo.descriptionText}
                    </p>
                </div>

                {noIndex && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-warning/30 bg-warning/10 text-warning">
                        noindex enabled
                    </span>
                )}
            </div>

            {/* action result alert */}
            {serverState?.message && (
                <div
                    className={`rounded-lg border px-4 py-2.5 text-xs ${
                        serverState.success
                            ? "bg-success/10 border-success/20 text-success"
                            : "bg-destructive/10 border-destructive/20 text-destructive"
                    }`}
                >
                    {serverState.message}
                </div>
            )}

            {/* search snippet live preview */}
            <div className="rounded-lg border border-border bg-background p-4 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted block">
                    Search Result Preview
                </span>
                <p className="text-sm font-semibold text-accent truncate">
                    {titleValue || pageSeo.title}
                </p>
                <p className="text-[11px] font-mono text-success truncate">
                    {resolvedCanonicalPreview}
                </p>
                <p className="text-xs text-muted line-clamp-2">
                    {descriptionValue || pageSeo.description}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* meta title field */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label
                            htmlFor={`title-${pageSeo.routePath}`}
                            className="block text-xs font-medium text-foreground-secondary"
                        >
                            Meta Title
                        </label>
                        <span className="text-[11px] text-muted">
                            {titleValue.length}/{SEO_DEFAULTS.TITLE_MAX_CHARS}
                        </span>
                    </div>
                    <input
                        id={`title-${pageSeo.routePath}`}
                        name="title"
                        type="text"
                        value={titleValue}
                        onChange={(e) => setTitleValue(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none transition-colors"
                    />
                    {fieldErrors?.title && (
                        <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
                    )}
                </div>

                {/* optional canonical path override */}
                <div className="space-y-1.5">
                    <label
                        htmlFor={`canonical-${pageSeo.routePath}`}
                        className="block text-xs font-medium text-foreground-secondary"
                    >
                        Canonical URL Override (Optional)
                    </label>
                    <input
                        id={`canonical-${pageSeo.routePath}`}
                        name="canonicalUrl"
                        type="text"
                        value={canonicalUrl}
                        onChange={(e) => setCanonicalUrl(e.target.value)}
                        placeholder={`Auto: ${resolvedCanonicalPreview}`}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                    />
                    {fieldErrors?.canonicalUrl && (
                        <p className="text-xs text-destructive">{fieldErrors.canonicalUrl[0]}</p>
                    )}
                </div>
            </div>

            {/* meta description field */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                    <label
                        htmlFor={`description-${pageSeo.routePath}`}
                        className="block text-xs font-medium text-foreground-secondary"
                    >
                        Meta Description
                    </label>
                    <span className="text-[11px] text-muted">
                        {descriptionValue.length}/{SEO_DEFAULTS.DESCRIPTION_MAX_CHARS} (recommended &le; 160)
                    </span>
                </div>
                <textarea
                    id={`description-${pageSeo.routePath}`}
                    name="description"
                    rows={2}
                    value={descriptionValue}
                    onChange={(e) => setDescriptionValue(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none transition-colors resize-none"
                />
                {fieldErrors?.description && (
                    <p className="text-xs text-destructive">{fieldErrors.description[0]}</p>
                )}
            </div>

            {/* platform opengraph image upload and fallback url */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-border">
                <div className="space-y-1.5">
                    <label
                        htmlFor={`ogFile-${pageSeo.routePath}`}
                        className="block text-xs font-medium text-foreground-secondary"
                    >
                        Upload Platform OG Banner (JPEG, PNG, WebP &le; 5MB)
                    </label>
                    <input
                        id={`ogFile-${pageSeo.routePath}`}
                        name="ogImageFile"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => setSelectedFileName(e.target.files?.[0]?.name || "")}
                        className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-surface-hover cursor-pointer"
                    />
                    {selectedFileName && (
                        <p className="text-[11px] text-accent">
                            Ready to upload: {selectedFileName}
                        </p>
                    )}
                    {fieldErrors?.ogImageFile && (
                        <p className="text-xs text-destructive">{fieldErrors.ogImageFile[0]}</p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <label
                        htmlFor={`ogUrl-${pageSeo.routePath}`}
                        className="block text-xs font-medium text-foreground-secondary"
                    >
                        Current / External OG Image URL
                    </label>
                    <input
                        id={`ogUrl-${pageSeo.routePath}`}
                        name="ogImageUrl"
                        type="text"
                        value={clearOgImage ? "" : ogImageUrl}
                        disabled={clearOgImage}
                        onChange={(e) => setOgImageUrl(e.target.value)}
                        placeholder="/uploads/seo/... or https://..."
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors disabled:opacity-50"
                    />
                    {fieldErrors?.ogImageUrl && (
                        <p className="text-xs text-destructive">{fieldErrors.ogImageUrl[0]}</p>
                    )}
                </div>
            </div>

            {/* footer checkboxes & save action */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border">
                <div className="flex flex-wrap items-center gap-5 text-xs text-foreground">
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            name="noIndex"
                            checked={noIndex}
                            onChange={(e) => setNoIndex(e.target.checked)}
                            className="rounded border-border text-accent focus:ring-accent"
                        />
                        <span>Exclude from search indexing (noindex)</span>
                    </label>

                    {ogImageUrl && (
                        <label className="flex items-center gap-2 cursor-pointer text-muted">
                            <input
                                type="checkbox"
                                name="clearOgImage"
                                checked={clearOgImage}
                                onChange={(e) => setClearOgImage(e.target.checked)}
                                className="rounded border-border text-destructive focus:ring-destructive"
                            />
                            <span>Remove current OG image</span>
                        </label>
                    )}
                </div>

                <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-lg bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors disabled:opacity-50 cursor-pointer"
                >
                    {isPending ? "Saving..." : "Save SEO Settings"}
                </button>
            </div>
        </form>
    )
}
