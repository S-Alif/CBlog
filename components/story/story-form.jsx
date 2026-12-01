/**
 * story editor form — components/story/story-form.jsx
 *
 * interactive form for drafting and updating fiction stories.
 * validates input on client with zod before invoking server actions.
 */

"use client"

import { useState, useTransition } from "react"
import { storySchema } from "@/lib/story/validation"
import { createStoryAction } from "@/lib/actions/story/create-story-action"
import { updateStoryAction } from "@/lib/actions/story/update-story-action"

/**
 * author form component for stories.
 *
 * @param {Object} props — component props
 * @param {Object} [props.story] — existing story data if editing
 * @param {boolean} [props.isAdmin=false] — whether current user is an administrator
 * @param {boolean} [props.canCurate=false] — whether current user can publish platform originals or feature stories
 * @returns {JSX.Element} story edit form
 */
export default function StoryForm({
    story,
    isAdmin = false,
    canCurate = false,
}) {
    const allowCuration = canCurate || isAdmin
    const isEditing = !!story?._id
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    const [showSeoSettings, setShowSeoSettings] = useState(false)

    /**
     * validates story fields on client with zod and dispatches create/update action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = storySchema.safeParse({
            title: formData.get("title"),
            synopsis: formData.get("synopsis"),
            genres: formData.get("genres") || "",
            isFreePreview: formData.get("isFreePreview") === "on",
            isPlatformStory: isAdmin ? formData.get("isPlatformStory") === "on" : false,
            isFeatured: isAdmin ? formData.get("isFeatured") === "on" : false,
            metaTitle: formData.get("metaTitle") || "",
            metaDescription: formData.get("metaDescription") || "",
            shareImage: formData.get("shareImage") || "",
            status: formData.get("status") || "draft",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = isEditing
                ? await updateStoryAction({
                      ...parsed.data,
                      storyId: story._id,
                  })
                : await createStoryAction(parsed.data)

            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6"
        >
            {/* error notification banner */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* story title input */}
            <div className="space-y-1">
                <label
                    htmlFor="title"
                    className="block text-xs font-medium text-foreground"
                >
                    Story Title
                </label>
                <input
                    id="title"
                    name="title"
                    type="text"
                    defaultValue={story?.title || ""}
                    placeholder="e.g. Chronicles of Eldoria"
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-base font-semibold text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                />
                {fieldErrors?.title && (
                    <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
                )}
            </div>

            {/* story synopsis / description input */}
            <div className="space-y-1">
                <label
                    htmlFor="synopsis"
                    className="block text-xs font-medium text-foreground"
                >
                    Synopsis & Story Blurb
                </label>
                <textarea
                    id="synopsis"
                    name="synopsis"
                    rows={4}
                    defaultValue={story?.synopsis || ""}
                    placeholder="Hook your readers with a compelling summary..."
                    required
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors resize-none"
                />
                {fieldErrors?.synopsis && (
                    <p className="text-xs text-destructive">{fieldErrors.synopsis[0]}</p>
                )}
            </div>

            {/* genres and category tags */}
            <div className="space-y-1">
                <label
                    htmlFor="genres"
                    className="block text-xs font-medium text-foreground"
                >
                    Genres (comma-separated)
                </label>
                <input
                    id="genres"
                    name="genres"
                    type="text"
                    defaultValue={story?.genres?.join(", ") || ""}
                    placeholder="fantasy, sci-fi, thriller, romance"
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                />
            </div>

            {/* free preview configuration */}
            <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
                <label className="flex items-start gap-3 cursor-pointer">
                    <input
                        type="checkbox"
                        name="isFreePreview"
                        defaultChecked={story?.isFreePreview || false}
                        className="mt-0.5 rounded border-border text-accent focus:ring-accent"
                    />
                    <div className="space-y-0.5">
                        <span className="text-sm font-semibold text-foreground">
                            Enable Free Preview (Chapter 1 Free)
                        </span>
                        <p className="text-xs text-muted leading-relaxed">
                            Allows all readers to read Chapter 1 for free to get hooked.
                            Writers can set a maximum of 2 stories as free preview on their account.
                        </p>
                    </div>
                </label>
                {fieldErrors?.isFreePreview && (
                    <p className="text-xs text-destructive">{fieldErrors.isFreePreview[0]}</p>
                )}
            </div>

            {/* publication status selector */}
            <div className="space-y-2">
                <label className="block text-xs font-medium text-foreground">
                    Publication Status
                </label>
                <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                        <input
                            type="radio"
                            name="status"
                            value="draft"
                            defaultChecked={!story || story.status === "draft"}
                            className="text-accent focus:ring-accent"
                        />
                        <span>Draft (visible only to you)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                        <input
                            type="radio"
                            name="status"
                            value="published"
                            defaultChecked={story?.status === "published"}
                            className="text-accent focus:ring-accent"
                        />
                        <span>Published (live immediately)</span>
                    </label>
                </div>
            </div>

            {/* platform curation options for originals and featured picks */}
            {allowCuration && (
                <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-3">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider block">
                        Platform Curation &amp; Featured Picks
                    </span>

                    <label className="flex items-start gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            name="isPlatformStory"
                            defaultChecked={story?.isPlatformStory || false}
                            className="mt-0.5 rounded border-border text-accent focus:ring-accent"
                        />
                        <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-foreground">
                                Publish as Platform-Owned Original
                            </span>
                            <p className="text-[11px] text-muted leading-relaxed">
                                100% revenue goes to platform. Subscription grants preview access only; readers must purchase full access.
                            </p>
                        </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            name="isFeatured"
                            defaultChecked={story?.isFeatured || false}
                            className="mt-0.5 rounded border-border text-accent focus:ring-accent"
                        />
                        <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-foreground">
                                Feature as &ldquo;Platform Pick&rdquo;
                            </span>
                            <p className="text-[11px] text-muted leading-relaxed">
                                Highlights this story on featured discovery sections. Writer stories keep their normal 70% split.
                            </p>
                        </div>
                    </label>
                </div>
            )}

            {/* custom seo & open graph settings accordion */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
                <button
                    type="button"
                    onClick={() => setShowSeoSettings(!showSeoSettings)}
                    className="flex w-full items-center justify-between text-xs font-semibold text-foreground uppercase tracking-wider text-left"
                >
                    <span>SEO & Social Share Settings</span>
                    <span className="text-xs text-muted">
                        {showSeoSettings ? "Hide ▲" : "Show ▼"}
                    </span>
                </button>

                {showSeoSettings && (
                    <div className="space-y-4 pt-3 border-t border-border">
                        <div className="space-y-1">
                            <label
                                htmlFor="metaTitle"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                Search Engine Title
                            </label>
                            <input
                                id="metaTitle"
                                name="metaTitle"
                                type="text"
                                defaultValue={story?.seo?.metaTitle || ""}
                                placeholder="Custom title for Google search"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                            />
                        </div>

                        <div className="space-y-1">
                            <label
                                htmlFor="metaDescription"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                Search Engine Description
                            </label>
                            <textarea
                                id="metaDescription"
                                name="metaDescription"
                                rows={2}
                                defaultValue={story?.seo?.metaDescription || ""}
                                placeholder="Search summary (max 200 chars)"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors resize-none"
                            />
                        </div>

                        <div className="space-y-1">
                            <label
                                htmlFor="shareImage"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                Social Share Image URL
                            </label>
                            <input
                                id="shareImage"
                                name="shareImage"
                                type="url"
                                defaultValue={story?.seo?.shareImage || ""}
                                placeholder="https://example.com/cover-image.png"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                            />
                            <p className="text-[11px] text-muted">
                                external image link hosted by you
                            </p>
                            {fieldErrors?.shareImage && (
                                <p className="text-xs text-destructive">{fieldErrors.shareImage[0]}</p>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* submit action button */}
            <div className="pt-2">
                <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-lg bg-accent px-6 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring transition-colors disabled:opacity-50"
                >
                    {isPending
                        ? "Saving Story..."
                        : isEditing
                            ? "Update Story"
                            : "Create Story & Add Chapters"}
                </button>
            </div>
        </form>
    )
}
