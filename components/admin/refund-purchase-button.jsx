/**
 * refund purchase button — components/admin/refund-purchase-button.jsx
 *
 * two-click inline confirmation button for issuing refunds on fulfilled
 * purchase ledger entries inside /admin/finance.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import { useRouter } from "next/navigation"
import { refundPurchaseAction } from "@/lib/actions/admin/refund-purchase-action"

/**
 * renders safe two-step refund button for an eligible purchase row.
 *
 * @param {Object} props — button props
 * @param {string} props.purchaseId — target purchase id
 * @returns {JSX.Element} inline confirm refund button
 */
export default function RefundPurchaseButton({ purchaseId }) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [isConfirming, setIsConfirming] = useState(false)
    const [errorMessage, setErrorMessage] = useState("")

    /**
     * executes the refund action and refreshes the finance ledger view.
     */
    function handleConfirmRefund() {
        setErrorMessage("")
        startTransition(async () => {
            const response = await refundPurchaseAction({ purchaseId })
            if (response?.success) {
                setIsConfirming(false)
                router.refresh()
            } else {
                setErrorMessage(response?.message || "refund failed")
            }
        })
    }

    if (isConfirming) {
        return (
            <div className="space-y-1 text-right">
                <div className="inline-flex items-center gap-1.5">
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={handleConfirmRefund}
                        className="rounded-md bg-destructive px-2 py-1 text-[11px] font-semibold text-white hover:bg-destructive/90 disabled:opacity-50 cursor-pointer"
                    >
                        {isPending ? "Refunding..." : "Confirm"}
                    </button>
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                            setIsConfirming(false)
                            setErrorMessage("")
                        }}
                        className="rounded-md border border-border px-2 py-1 text-[11px] text-muted hover:text-foreground cursor-pointer"
                    >
                        Cancel
                    </button>
                </div>
                {errorMessage && (
                    <p className="text-[10px] text-destructive">
                        {errorMessage}
                    </p>
                )}
            </div>
        )
    }

    return (
        <button
            type="button"
            onClick={() => setIsConfirming(true)}
            className="rounded-md border border-destructive/30 px-2.5 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
        >
            Refund
        </button>
    )
}
