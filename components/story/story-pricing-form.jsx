/**
 * story pricing form — components/story/story-pricing-form.jsx
 *
 * author settings form for configuring chapter pricing, full book discounts (15%),
 * and free preview privileges. validates with zod before saving.
 */

"use client"

import { useState, useTransition } from "react"
import { storyPricingSchema } from "@/lib/story/validation"
import { updateStoryPricingAction } from "@/lib/actions/story/update-story-pricing-action"

/**
 * pricing and free preview configuration component.
 *
 * @param {Object} props — component props
 * @param {Object} props.story — parent story data
 * @param {Array<Object>} props.chapters — list of chapters for calculating estimates
 * @param {Object} props.quota — free preview quota status ({ used, total, canSetFreePreview })
 * @returns {JSX.Element} interactive pricing form
 */
export default function StoryPricingForm({
    story,
    chapters = [],
    quota,
}) {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    const isPlatformStory = Boolean(story.isPlatformStory)
    const [isFreePreview, setIsFreePreview] = useState(story.isFreePreview || false)
    const [chapterPrice, setChapterPrice] = useState(isPlatformStory ? 0.35 : 0.50)
    const [discountPercent, setDiscountPercent] = useState(story.discountPercent || 15)

    /* calculate live revenue estimate */
    const totalChapters = chapters.length
    const paidChaptersCount = isFreePreview ? Math.max(0, totalChapters - 1) : totalChapters
    const estimatedSum = paidChaptersCount * chapterPrice
    const discountedTotal = Number((estimatedSum * (1 - discountPercent / 100)).toFixed(2))
    const writerShare70 = isPlatformStory ? 0 : Number((discountedTotal * 0.70).toFixed(2))
    const platformShare30 = isPlatformStory ? discountedTotal : Number((discountedTotal * 0.30).toFixed(2))

    /**
     * validates pricing inputs on client with zod and updates story pricing.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = storyPricingSchema.safeParse({
            isFreePreview,
            defaultChapterPrice: Number(formData.get("defaultChapterPrice")),
            discountPercent: Number(formData.get("discountPercent")),
            applyToAllChapters: formData.get("applyToAllChapters") === "on",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await updateStoryPricingAction({
                ...parsed.data,
                storyId: story._id,
            })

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
            {/* status feedback banners */}
            {serverState?.success && (
                <div className="rounded-lg bg-success/10 border border-success/20 px-4 py-3 text-xs text-success">
                    {serverState.message}
                </div>
            )}

            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* free preview quota panel */}
            <div className="rounded-xl border border-border bg-surface-hover/30 p-5 space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                        Free Preview Status
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-surface text-muted">
                        {quota?.used || 0} of {quota?.total || 2} free preview slots used
                    </span>
                </div>

                <label className="flex items-start gap-3 cursor-pointer pt-1">
                    <input
                        type="checkbox"
                        name="isFreePreview"
                        checked={isFreePreview}
                        onChange={(e) => setIsFreePreview(e.target.checked)}
                        disabled={!isFreePreview && quota && !quota.canSetFreePreview}
                        className="mt-0.5 rounded border-border text-accent focus:ring-accent disabled:opacity-50"
                    />
                    <div className="space-y-0.5">
                        <span className="text-xs font-semibold text-foreground">
                            Unlock Chapter 1 for Free
                        </span>
                        <p className="text-[11px] text-muted leading-relaxed">
                            Lets all readers read Chapter 1 without paying. Proven to increase full story sales by over 60%.
                        </p>
                    </div>
                </label>

                {fieldErrors?.isFreePreview && (
                    <p className="text-xs text-destructive">{fieldErrors.isFreePreview[0]}</p>
                )}
            </div>

            {/* chapter price and discount controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label
                        htmlFor="defaultChapterPrice"
                        className="block text-xs font-medium text-foreground"
                    >
                        Default Chapter Price (USD)
                    </label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs text-muted select-none">
                            $
                        </span>
                        <input
                            id="defaultChapterPrice"
                            name="defaultChapterPrice"
                            type="number"
                            step="0.05"
                            min="0.15"
                            max="5.00"
                            value={chapterPrice}
                            onChange={(e) => setChapterPrice(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-border bg-surface pl-7 pr-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none transition-colors"
                        />
                    </div>
                    {fieldErrors?.defaultChapterPrice && (
                        <p className="text-xs text-destructive">{fieldErrors.defaultChapterPrice[0]}</p>
                    )}
                    <p className="text-[10px] text-muted">
                        {isPlatformStory
                            ? "platform originals are priced slightly lower (recommended: $0.25 – $0.45)"
                            : "recommended: $0.49 – $0.99 per chapter"}
                    </p>
                </div>

                <div className="space-y-1">
                    <label
                        htmlFor="discountPercent"
                        className="block text-xs font-medium text-foreground"
                    >
                        Full Story Purchase Discount
                    </label>
                    <div className="relative">
                        <input
                            id="discountPercent"
                            name="discountPercent"
                            type="number"
                            min="0"
                            max="50"
                            value={discountPercent}
                            onChange={(e) => setDiscountPercent(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none transition-colors"
                        />
                        <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-muted select-none">
                            %
                        </span>
                    </div>
                    {fieldErrors?.discountPercent && (
                        <p className="text-xs text-destructive">{fieldErrors.discountPercent[0]}</p>
                    )}
                    <p className="text-[10px] text-muted">
                        standard platform discount is 15%
                    </p>
                </div>
            </div>

            {/* apply to all chapters checkbox */}
            <div>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                    <input
                        type="checkbox"
                        name="applyToAllChapters"
                        defaultChecked
                        className="rounded border-border text-accent focus:ring-accent"
                    />
                    <span>Apply this price to all existing paid chapters</span>
                </label>
            </div>

            {/* live revenue split calculation card */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider block">
                    Earnings & Payout Estimate ({totalChapters} Chapters)
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="rounded-lg bg-surface-hover/50 p-2.5 space-y-0.5">
                        <span className="text-[10px] text-muted block">
                            Sum of Chapters
                        </span>
                        <span className="text-sm font-bold text-foreground">
                            ${estimatedSum.toFixed(2)}
                        </span>
                    </div>

                    <div className="rounded-lg bg-accent/10 border border-accent/20 p-2.5 space-y-0.5">
                        <span className="text-[10px] text-accent block font-medium">
                            Full Story ({discountPercent}% Off)
                        </span>
                        <span className="text-sm font-bold text-accent">
                            ${discountedTotal.toFixed(2)}
                        </span>
                    </div>

                    <div className="rounded-lg bg-success/10 border border-success/20 p-2.5 space-y-0.5">
                        <span className="text-[10px] text-success block font-medium">
                            {isPlatformStory ? "Author Earns (0%)" : "Author Earns (70%)"}
                        </span>
                        <span className="text-sm font-bold text-success">
                            ${writerShare70.toFixed(2)}
                        </span>
                    </div>

                    <div className="rounded-lg bg-surface-hover/50 p-2.5 space-y-0.5">
                        <span className="text-[10px] text-muted block">
                            {isPlatformStory ? "Platform (100%)" : "Platform (30%)"}
                        </span>
                        <span className="text-sm font-bold text-muted">
                            ${platformShare30.toFixed(2)}
                        </span>
                    </div>
                </div>

                <p className="text-[11px] text-muted leading-relaxed">
                    Buying the complete story at once rewards readers with a {discountPercent}% discount
                    and secures immediate guaranteed earnings for you. Readers can buy up to 3 complete stories per month.
                </p>
            </div>

            {/* save pricing submit button */}
            <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring transition-colors disabled:opacity-50"
            >
                {isPending ? "Updating Pricing..." : "Save Pricing Settings"}
            </button>
        </form>
    )
}
