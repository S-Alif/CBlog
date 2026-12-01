/**
 * chapter paywall purchase actions — components/story/chapter-purchase-actions.jsx
 *
 * interactive checkout actions rendered inside a locked chapter paywall.
 * allows buying the single chapter or opening the full-story purchase screen.
 */

"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { purchaseChapterAction } from "@/lib/actions/stripe/purchase-chapter-action"
import { purchaseStoryAction } from "@/lib/actions/stripe/purchase-story-action"
import UnlockSlotButton from "@/components/story/unlock-slot-button"

/**
 * paywall checkout action buttons for locked chapters.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — parent story identifier
 * @param {string} props.storySlug — parent story url slug
 * @param {string} props.chapterId — target chapter identifier
 * @param {number} props.chapterNumber — chapter sequence number
 * @param {number} props.chapterPrice — single chapter price in usd
 * @param {number} props.discountedTotal — discounted complete story price
 * @param {boolean} props.isLoggedIn — whether reader is signed in
 * @param {boolean} [props.isPlatformStory=false] — whether story is platform-owned
 * @param {Object|null} [props.subscriptionStatus=null] — active pass summary and slot state
 * @returns {JSX.Element} chapter and full story checkout controls
 */
export default function ChapterPurchaseActions({
    storyId,
    storySlug,
    chapterId,
    chapterNumber,
    chapterPrice,
    discountedTotal,
    isLoggedIn,
    isPlatformStory = false,
    subscriptionStatus = null,
}) {
    const [isChapterPending, startChapterTransition] = useTransition()
    const [isStoryPending, startStoryTransition] = useTransition()
    const [errorMessage, setErrorMessage] = useState("")

    /**
     * initiates stripe checkout for unlocking just this chapter.
     */
    function handleBuyChapter() {
        setErrorMessage("")
        startChapterTransition(async () => {
            const response = await purchaseChapterAction({ chapterId })
            if (response && !response.success) {
                setErrorMessage(response.message || "could not start checkout")
            }
        })
    }

    /**
     * initiates stripe checkout for unlocking the complete story bundle.
     */
    function handleBuyFullStory() {
        setErrorMessage("")
        startStoryTransition(async () => {
            const response = await purchaseStoryAction({
                storyId,
                couponCode: "",
            })
            if (response && !response.success) {
                setErrorMessage(response.message || "could not start checkout")
            }
        })
    }

    return (
        <div className="space-y-4">
            {errorMessage && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-2.5 text-xs text-destructive max-w-md mx-auto">
                    {errorMessage}
                </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                {!isLoggedIn ? (
                    <Link
                        href={`/login?next=/story/${storySlug}/chapter/${chapterNumber}`}
                        className="rounded-lg bg-accent px-6 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm"
                    >
                        Sign In to Unlock Chapter (${chapterPrice.toFixed(2)})
                    </Link>
                ) : (
                    <>
                        {!isPlatformStory && subscriptionStatus?.hasActivePass && (
                            <UnlockSlotButton
                                storyId={storyId}
                                slotsRemaining={subscriptionStatus.slotsRemaining}
                                disabled={isChapterPending || isStoryPending}
                                onError={setErrorMessage}
                            />
                        )}

                        <button
                            type="button"
                            disabled={isChapterPending || isStoryPending}
                            onClick={handleBuyChapter}
                            className="rounded-lg border border-border bg-surface px-5 py-2.5 text-xs font-bold text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
                        >
                            {isChapterPending
                                ? "Redirecting..."
                                : `Buy Chapter ${chapterNumber} ($${chapterPrice.toFixed(2)})`}
                        </button>

                        {discountedTotal > 0 && (
                            <button
                                type="button"
                                disabled={isChapterPending || isStoryPending}
                                onClick={handleBuyFullStory}
                                className="rounded-lg bg-accent px-6 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isStoryPending
                                    ? "Redirecting..."
                                    : `Unlock Full Story ($${discountedTotal.toFixed(2)})`}
                            </button>
                        )}
                    </>
                )}

                <Link
                    href={`/story/${storySlug}`}
                    className="rounded-lg border border-border px-4 py-2.5 text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                >
                    Apply Coupon / TOC
                </Link>
            </div>
        </div>
    )
}
