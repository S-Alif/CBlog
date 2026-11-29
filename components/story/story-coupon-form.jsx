/**
 * story coupon management form — components/story/story-coupon-form.jsx
 *
 * allows writers to create, update, pause, or delete a single discount
 * coupon for their story, with live 70/30 payout previews after discounts.
 */

"use client"

import { useState, useTransition } from "react"
import { couponFormSchema } from "@/lib/coupon/validation"
import { upsertCouponAction } from "@/lib/actions/coupon/upsert-coupon-action"
import { toggleCouponAction } from "@/lib/actions/coupon/toggle-coupon-action"
import { deleteCouponAction } from "@/lib/actions/coupon/delete-coupon-action"

/**
 * generates a readable random promo code suffix for quick coupon setup.
 *
 * @returns {string} random uppercase promo code
 */
function buildRandomCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    let suffix = ""
    for (let index = 0; index < 6; index += 1) {
        suffix += alphabet[Math.floor(Math.random() * alphabet.length)]
    }
    return `READ-${suffix}`
}

/**
 * writer coupon manager component for a single story.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — parent story identifier
 * @param {Object|null} [props.initialCoupon] — existing coupon data if configured
 * @param {number} [props.discountedStoryTotal=0] — full story price after bundle discount
 * @returns {JSX.Element} interactive coupon setup card
 */
export default function StoryCouponForm({
    storyId,
    initialCoupon = null,
    discountedStoryTotal = 0,
}) {
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    const [coupon, setCoupon] = useState(initialCoupon)
    const [codeInput, setCodeInput] = useState(initialCoupon?.code || "")
    const [discountPercent, setDiscountPercent] = useState(initialCoupon?.discountPercent || 10)
    const [expiresAt, setExpiresAt] = useState(
        initialCoupon?.expiresAt ? initialCoupon.expiresAt.slice(0, 10) : ""
    )
    const [isActive, setIsActive] = useState(
        initialCoupon ? Boolean(initialCoupon.isActive) : true
    )

    /* calculate post-coupon price and 70/30 revenue split */
    const safeBase = Math.max(0, Number(discountedStoryTotal) || 0)
    const safeDiscount = Math.min(99, Math.max(0, Number(discountPercent) || 0))
    const finalReaderPrice = Number((safeBase * (1 - safeDiscount / 100)).toFixed(2))
    const writerEarnings = Number((finalReaderPrice * 0.70).toFixed(2))
    const platformShare = Number((finalReaderPrice * 0.30).toFixed(2))

    /**
     * fills the code field with a generated promo code.
     */
    function handleGenerateCode() {
        setCodeInput(buildRandomCode())
    }

    /**
     * validates coupon fields on client with zod and saves the story coupon.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSaveCoupon(event) {
        event.preventDefault()
        setServerState(null)

        const parsed = couponFormSchema.safeParse({
            code: codeInput,
            discountPercent,
            expiresAt,
            isActive,
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await upsertCouponAction({
                ...parsed.data,
                storyId,
            })

            setServerState(response)
            if (response?.success && response.data?.coupon) {
                setCoupon(response.data.coupon)
                setCodeInput(response.data.coupon.code)
                setIsActive(response.data.coupon.isActive)
            } else if (!response?.success && response?.data && typeof response.data === "object") {
                setFieldErrors(response.data)
            }
        })
    }

    /**
     * toggles active state of the existing coupon without changing its code.
     */
    function handleToggleStatus() {
        setServerState(null)
        setFieldErrors({})

        startTransition(async () => {
            const response = await toggleCouponAction({ storyId })
            setServerState(response)
            if (response?.success && typeof response.data?.isActive === "boolean") {
                setIsActive(response.data.isActive)
                setCoupon((prev) => (prev ? { ...prev, isActive: response.data.isActive } : prev))
            }
        })
    }

    /**
     * removes the coupon attached to this story and resets form fields.
     */
    function handleDeleteCoupon() {
        setServerState(null)
        setFieldErrors({})

        startTransition(async () => {
            const response = await deleteCouponAction({ storyId })
            setServerState(response)
            if (response?.success) {
                setCoupon(null)
                setCodeInput("")
                setDiscountPercent(10)
                setExpiresAt("")
                setIsActive(true)
            }
        })
    }

    return (
        <div className="space-y-6">
            {/* status feedback banner */}
            {serverState?.message && (
                <div
                    className={`rounded-lg border px-4 py-3 text-xs ${
                        serverState.success
                            ? "bg-success/10 border-success/20 text-success"
                            : "bg-destructive/10 border-destructive/20 text-destructive"
                    }`}
                >
                    {serverState.message}
                </div>
            )}

            {/* active coupon overview card */}
            {coupon && (
                <div className="rounded-xl border border-border bg-surface-hover/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold tracking-wider px-2.5 py-1 rounded bg-surface border border-border text-foreground">
                                {coupon.code}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-accent/10 text-accent border-accent/20">
                                {coupon.discountPercent}% OFF
                            </span>
                            <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                                    coupon.isActive
                                        ? "bg-success/10 text-success border-success/20"
                                        : "bg-surface-hover text-muted border-border"
                                }`}
                            >
                                {coupon.isActive ? "Active" : "Paused"}
                            </span>
                        </div>
                        <p className="text-[11px] text-muted">
                            Redeemed by {coupon.usedCount || 0}{" "}
                            {coupon.usedCount === 1 ? "reader" : "readers"} (1 use per reader)
                            {coupon.expiresAt
                                ? ` • Expires ${new Date(coupon.expiresAt).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                  })}`
                                : " • No expiration"}
                        </p>
                    </div>

                    {/* quick pause and delete controls */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleToggleStatus}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
                        >
                            {coupon.isActive ? "Pause" : "Activate"}
                        </button>
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleDeleteCoupon}
                            className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            )}

            {/* coupon creation or edit form */}
            <form
                onSubmit={handleSaveCoupon}
                noValidate
                className="space-y-5"
            >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* promo code input */}
                    <div className="space-y-1">
                        <div className="flex items-center justify-between">
                            <label
                                htmlFor="couponCode"
                                className="block text-xs font-medium text-foreground"
                            >
                                Coupon Code
                            </label>
                            <button
                                type="button"
                                onClick={handleGenerateCode}
                                className="text-[11px] font-medium text-accent hover:text-accent-hover"
                            >
                                Generate
                            </button>
                        </div>
                        <input
                            id="couponCode"
                            name="code"
                            type="text"
                            value={codeInput}
                            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                            placeholder="e.g. LAUNCH10"
                            maxLength={20}
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs font-mono uppercase tracking-wider text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                        />
                        {fieldErrors?.code && (
                            <p className="text-xs text-destructive">{fieldErrors.code[0]}</p>
                        )}
                    </div>

                    {/* discount percentage input */}
                    <div className="space-y-1">
                        <label
                            htmlFor="couponDiscountPercent"
                            className="block text-xs font-medium text-foreground"
                        >
                            Extra Discount (%)
                        </label>
                        <div className="relative">
                            <input
                                id="couponDiscountPercent"
                                name="discountPercent"
                                type="number"
                                min={1}
                                max={99}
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
                    </div>

                    {/* optional expiry date picker */}
                    <div className="space-y-1">
                        <label
                            htmlFor="couponExpiresAt"
                            className="block text-xs font-medium text-foreground"
                        >
                            Expiration Date (Optional)
                        </label>
                        <input
                            id="couponExpiresAt"
                            name="expiresAt"
                            type="date"
                            value={expiresAt}
                            onChange={(e) => setExpiresAt(e.target.value)}
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none transition-colors"
                        />
                        {fieldErrors?.expiresAt && (
                            <p className="text-xs text-destructive">{fieldErrors.expiresAt[0]}</p>
                        )}
                    </div>
                </div>

                {/* active toggle */}
                <div>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                        <input
                            type="checkbox"
                            name="isActive"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                            className="rounded border-border text-accent focus:ring-accent"
                        />
                        <span>Enable this coupon immediately (one-time use per reader)</span>
                    </label>
                </div>

                {/* post-coupon 70/30 split preview */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider block">
                        Revenue After Coupon (Full Story Purchase)
                    </span>

                    {safeBase <= 0 ? (
                        <p className="text-xs text-muted">
                            Add at least one paid chapter to preview post-coupon payouts.
                        </p>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                            <div className="rounded-lg bg-surface-hover/50 p-2.5 space-y-0.5">
                                <span className="text-[10px] text-muted block">
                                    Full Story Price
                                </span>
                                <span className="text-sm font-bold text-foreground">
                                    ${safeBase.toFixed(2)}
                                </span>
                            </div>

                            <div className="rounded-lg bg-accent/10 border border-accent/20 p-2.5 space-y-0.5">
                                <span className="text-[10px] text-accent block font-medium">
                                    With {safeDiscount}% Coupon
                                </span>
                                <span className="text-sm font-bold text-accent">
                                    ${finalReaderPrice.toFixed(2)}
                                </span>
                            </div>

                            <div className="rounded-lg bg-success/10 border border-success/20 p-2.5 space-y-0.5">
                                <span className="text-[10px] text-success block font-medium">
                                    You Earn (70%)
                                </span>
                                <span className="text-sm font-bold text-success">
                                    ${writerEarnings.toFixed(2)}
                                </span>
                            </div>

                            <div className="rounded-lg bg-surface-hover/50 p-2.5 space-y-0.5">
                                <span className="text-[10px] text-muted block">
                                    Platform (30%)
                                </span>
                                <span className="text-sm font-bold text-muted">
                                    ${platformShare.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    )}

                    <p className="text-[11px] text-muted">
                        The 70/30 revenue split applies after both the bundle discount and your coupon discount.
                    </p>
                </div>

                {/* save coupon button */}
                <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring transition-colors disabled:opacity-50"
                >
                    {isPending
                        ? "Saving Coupon..."
                        : coupon
                            ? "Update Coupon"
                            : "Create Story Coupon"}
                </button>
            </form>
        </div>
    )
}
