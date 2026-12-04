/**
 * story purchase and coupon box — components/story/story-purchase-box.jsx
 *
 * interactive purchase banner on public story pages.
 * allows readers to apply a writer coupon code, preview the discounted total,
 * and launch stripe checkout for the complete story.
 */

"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { validateCouponSchema } from "@/lib/stripe/validation"
import { validateCouponAction } from "@/lib/actions/stripe/validate-coupon-action"
import { purchaseStoryAction } from "@/lib/actions/stripe/purchase-story-action"
import UnlockSlotButton from "@/components/story/unlock-slot-button"

/**
 * interactive full-story checkout card with live coupon support.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — target story identifier
 * @param {string} props.storySlug — public url slug
 * @param {number} props.baseTotal — sum of paid chapter prices
 * @param {number} props.discountedTotal — price after full-story bundle discount
 * @param {number} props.discountPercent — bundle discount percentage
 * @param {number} props.paidChaptersCount — count of paid chapters
 * @param {number|null} props.firstChapterNumber — first chapter number for reading link
 * @param {boolean} props.isLoggedIn — whether visitor is signed in
 * @param {boolean} props.isAuthor — whether current user owns the story
 * @param {boolean} props.alreadyOwned — whether reader already purchased full story
 * @param {boolean} [props.isPlatformStory=false] — whether story is platform-owned
 * @param {Object|null} [props.subscriptionStatus=null] — active pass summary and slot state
 * @returns {JSX.Element} story purchase and coupon box
 */
export default function StoryPurchaseBox({
    storyId,
    storySlug,
    baseTotal,
    discountedTotal,
    discountPercent,
    paidChaptersCount,
    firstChapterNumber,
    isLoggedIn,
    isAuthor,
    alreadyOwned,
    isPlatformStory = false,
    subscriptionStatus = null,
}) {
    const [isCouponPending, startCouponTransition] = useTransition()
    const [isBuyPending, startBuyTransition] = useTransition()

    const [couponInput, setCouponInput] = useState("")
    const [appliedCoupon, setAppliedCoupon] = useState(null)
    const [couponError, setCouponError] = useState("")
    const [purchaseError, setPurchaseError] = useState("")

    const hasPaidChapters = paidChaptersCount > 0 && discountedTotal > 0
    const finalTotal = appliedCoupon
        ? Number((discountedTotal * (1 - appliedCoupon.discount / 100)).toFixed(2))
        : discountedTotal

    const startChapterHref = firstChapterNumber
        ? `/story/${storySlug}/chapter/${firstChapterNumber}`
        : "#"

    /**
     * validates coupon code with zod on client then verifies against server db.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — coupon apply submit event
     */
    function handleApplyCoupon(event) {
        event.preventDefault()
        setCouponError("")
        setPurchaseError("")

        const parsed = validateCouponSchema.safeParse({
            storyId,
            couponCode: couponInput,
        })

        if (!parsed.success) {
            const firstMessage = parsed.error.issues?.[0]?.message || "enter a valid coupon code"
            setCouponError(firstMessage)
            return
        }

        startCouponTransition(async () => {
            const response = await validateCouponAction(parsed.data)
            if (response?.success && response.data) {
                setAppliedCoupon({
                    code: response.data.code,
                    discount: response.data.discount,
                })
                setCouponInput(response.data.code)
            } else {
                setAppliedCoupon(null)
                setCouponError(response?.message || "invalid coupon code")
            }
        })
    }

    /**
     * clears any currently applied coupon code preview.
     */
    function handleRemoveCoupon() {
        setAppliedCoupon(null)
        setCouponInput("")
        setCouponError("")
    }

    /**
     * initiates stripe checkout for the complete story bundle.
     */
    function handleBuyStory() {
        setPurchaseError("")

        startBuyTransition(async () => {
            const response = await purchaseStoryAction({
                storyId,
                couponCode: appliedCoupon?.code || "",
            })

            if (response && !response.success) {
                setPurchaseError(response.message || "could not start checkout")
            }
        })
    }

    return (
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-serif text-xl font-semibold text-foreground">
                            Story Access &amp; Purchasing
                        </h2>
                        {hasPaidChapters && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-accent/10 text-accent border-accent/25">
                                {discountPercent}% Full Story Discount
                            </span>
                        )}
                        {appliedCoupon && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-success/10 text-success border-success/20">
                                +{appliedCoupon.discount}% Coupon ({appliedCoupon.code})
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-muted">
                        Buy once for permanent lifetime access, or read through your monthly subscription pass.
                    </p>
                </div>

                {/* price and primary call-to-action */}
                <div className="flex flex-wrap items-center gap-3">
                    {hasPaidChapters && !alreadyOwned && !isAuthor && (
                        <div className="text-right">
                            {baseTotal > finalTotal && (
                                <span className="text-xs text-muted line-through mr-1.5">
                                    ${baseTotal.toFixed(2)}
                                </span>
                            )}
                            <span className="text-xl font-extrabold text-foreground">
                                ${finalTotal.toFixed(2)}
                            </span>
                        </div>
                    )}

                    {isAuthor || alreadyOwned || !hasPaidChapters ? (
                        <Link
                            href={startChapterHref}
                            className="rounded-lg bg-accent px-5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm"
                        >
                            {alreadyOwned ? "Owned — Read Story" : "Start Reading"}
                        </Link>
                    ) : !isLoggedIn ? (
                        <Link
                            href={`/login?next=/story/${storySlug}`}
                            className="rounded-lg bg-accent px-5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm"
                        >
                            Sign In to Buy (${finalTotal.toFixed(2)})
                        </Link>
                    ) : (
                        <>
                            {!isPlatformStory && subscriptionStatus?.hasActivePass && (
                                <UnlockSlotButton
                                    storyId={storyId}
                                    slotsRemaining={subscriptionStatus.slotsRemaining}
                                    disabled={isBuyPending}
                                    onError={setPurchaseError}
                                />
                            )}

                            <button
                                type="button"
                                disabled={isBuyPending}
                                onClick={handleBuyStory}
                                className="rounded-lg bg-accent px-5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isBuyPending
                                    ? "Redirecting to Checkout..."
                                    : `Buy Complete Story ($${finalTotal.toFixed(2)})`}
                            </button>
                        </>
                    )}

                    {hasPaidChapters && !isAuthor && !alreadyOwned && firstChapterNumber && (
                        <Link
                            href={startChapterHref}
                            className="rounded-lg border border-border px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                        >
                            Start Reading
                        </Link>
                    )}
                </div>
            </div>

            {/* purchase error alert */}
            {purchaseError && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs text-destructive">
                    {purchaseError}
                </div>
            )}

            {/* coupon redemption bar for eligible logged-in buyers */}
            {hasPaidChapters && !alreadyOwned && !isAuthor && isLoggedIn && (
                <div className="pt-4 border-t border-border space-y-2">
                    <form
                        onSubmit={handleApplyCoupon}
                        noValidate
                        className="flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                        <label
                            htmlFor="storyCouponInput"
                            className="text-xs font-medium text-foreground shrink-0"
                        >
                            Have a writer coupon?
                        </label>

                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                            <input
                                id="storyCouponInput"
                                type="text"
                                value={couponInput}
                                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                disabled={Boolean(appliedCoupon)}
                                placeholder="ENTER CODE"
                                maxLength={20}
                                className="flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-mono uppercase tracking-wider text-foreground placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
                            />

                            {appliedCoupon ? (
                                <button
                                    type="button"
                                    onClick={handleRemoveCoupon}
                                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground transition-colors"
                                >
                                    Remove
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={isCouponPending || !couponInput.trim()}
                                    className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
                                >
                                    {isCouponPending ? "Checking..." : "Apply"}
                                </button>
                            )}
                        </div>
                    </form>

                    {couponError && (
                        <p className="text-xs text-destructive">{couponError}</p>
                    )}

                    {appliedCoupon && (
                        <p className="text-xs text-success">
                            Coupon {appliedCoupon.code} applied — you save an extra{" "}
                            {appliedCoupon.discount}% on checkout.
                        </p>
                    )}
                </div>
            )}

            {/* purchase terms and subscription notes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-border text-xs">
                <div className="rounded-xl bg-surface-elevated p-3.5 space-y-1">
                    <span className="font-semibold text-foreground block">
                        ✓ Lifetime Access
                    </span>
                    <p className="text-[11px] text-muted">
                        Complete story purchase unlocks all paid chapters permanently.
                    </p>
                </div>

                <div className="rounded-xl bg-surface-elevated p-3.5 space-y-1">
                    <span className="font-semibold text-foreground block">
                        ✓ Monthly Purchase Cap
                    </span>
                    <p className="text-[11px] text-muted">
                        Readers can fully buy a maximum of 3 stories per month.
                    </p>
                </div>

                <div className="rounded-xl bg-surface-elevated p-3.5 space-y-1">
                    <span className="font-semibold text-foreground block">
                        {isPlatformStory ? "✓ Platform Original" : "✓ $3.99/mo Monthly Pass"}
                    </span>
                    <p className="text-[11px] text-muted">
                        {isPlatformStory
                            ? "Subscription grants preview only. Purchase required to read the full story."
                            : "Subscribers get 3 story unlock slots refreshed every month."}
                    </p>
                </div>
            </div>
        </div>
    )
}
