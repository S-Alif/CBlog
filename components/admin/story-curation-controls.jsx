/**
 * admin story curation controls — components/admin/story-curation-controls.jsx
 *
 * interactive toggles allowing administrators to mark stories as
 * "platform pick" (featured) or "platform original" (100% platform revenue).
 */

"use client"

import { useState, useTransition } from "react"
import { toggleFeaturedStoryAction } from "@/lib/actions/admin/toggle-featured-story-action"
import { togglePlatformStoryAction } from "@/lib/actions/admin/toggle-platform-story-action"

/**
 * curation action buttons for a single story row in the admin portal.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — target story identifier
 * @param {boolean} props.initialFeatured — initial platform pick flag
 * @param {boolean} props.initialPlatformStory — initial platform ownership flag
 * @returns {JSX.Element} toggle buttons for featured pick and platform ownership
 */
export default function StoryCurationControls({
    storyId,
    initialFeatured,
    initialPlatformStory,
}) {
    const [isPending, startTransition] = useTransition()
    const [isFeatured, setIsFeatured] = useState(Boolean(initialFeatured))
    const [isPlatformStory, setIsPlatformStory] = useState(Boolean(initialPlatformStory))
    const [errorMessage, setErrorMessage] = useState("")

    /**
     * toggles featured "platform pick" placement for this story.
     */
    function handleToggleFeatured() {
        setErrorMessage("")
        startTransition(async () => {
            const response = await toggleFeaturedStoryAction({ storyId })
            if (response?.success && typeof response.data?.isFeatured === "boolean") {
                setIsFeatured(response.data.isFeatured)
            } else if (response && !response.success) {
                setErrorMessage(response.message)
            }
        })
    }

    /**
     * toggles platform-owned original classification for this story.
     */
    function handleTogglePlatformStory() {
        setErrorMessage("")
        startTransition(async () => {
            const response = await togglePlatformStoryAction({ storyId })
            if (response?.success && typeof response.data?.isPlatformStory === "boolean") {
                setIsPlatformStory(response.data.isPlatformStory)
            } else if (response && !response.success) {
                setErrorMessage(response.message)
            }
        })
    }

    return (
        <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    disabled={isPending}
                    onClick={handleToggleFeatured}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isFeatured
                            ? "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20"
                            : "border-border bg-surface text-foreground hover:bg-surface-hover"
                    }`}
                >
                    {isFeatured ? "★ Platform Pick" : "☆ Mark as Pick"}
                </button>

                <button
                    type="button"
                    disabled={isPending}
                    onClick={handleTogglePlatformStory}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isPlatformStory
                            ? "border-warning/40 bg-warning/10 text-warning hover:bg-warning/20"
                            : "border-border bg-surface text-muted hover:text-foreground hover:bg-surface-hover"
                    }`}
                >
                    {isPlatformStory ? "Platform Original" : "Set Platform Story"}
                </button>
            </div>

            {errorMessage && (
                <p className="text-[11px] text-destructive">{errorMessage}</p>
            )}
        </div>
    )
}
