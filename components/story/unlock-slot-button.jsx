/**
 * unlock story slot button — components/story/unlock-slot-button.jsx
 *
 * client button allowing monthly pass subscribers to spend 1 of their
 * 3 monthly story slots to unlock a story or its next 3 chapters inline.
 */

"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { unlockStorySlotAction } from "@/lib/actions/stripe/unlock-story-slot-action"

/**
 * button to redeem a subscription story slot and refresh unlocked content.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — story document id
 * @param {number} props.slotsRemaining — remaining slots in current billing period
 * @param {boolean} [props.disabled=false] — external disabled guard
 * @param {function} [props.onError] — optional callback receiving error message
 * @returns {JSX.Element} slot unlock button
 */
export default function UnlockSlotButton({
    storyId,
    slotsRemaining,
    disabled = false,
    onError,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [localError, setLocalError] = useState("")

    /**
     * dispatches slot redemption action and refreshes current route on success.
     */
    function handleRedeemSlot() {
        setLocalError("")
        if (onError) onError("")

        startTransition(async () => {
            const response = await unlockStorySlotAction({ storyId })

            if (response && !response.success) {
                const message = response.message || "could not unlock with monthly pass"
                if (onError) {
                    onError(message)
                } else {
                    setLocalError(message)
                }
                return
            }

            router.refresh()
        })
    }

    return (
        <div className="inline-flex flex-col items-center gap-1">
            <button
                type="button"
                disabled={disabled || isPending || slotsRemaining <= 0}
                onClick={handleRedeemSlot}
                className="rounded-lg border border-success/40 bg-success/10 px-4 py-2.5 text-xs font-bold text-success hover:bg-success/20 transition-colors disabled:opacity-50 cursor-pointer"
            >
                {isPending
                    ? "Unlocking..."
                    : slotsRemaining > 0
                        ? `Use 1 Pass Slot (${slotsRemaining}/3 left)`
                        : "Monthly Pass (0/3 slots left)"}
            </button>

            {localError && !onError && (
                <p className="text-[11px] text-destructive">
                    {localError}
                </p>
            )}
        </div>
    )
}
