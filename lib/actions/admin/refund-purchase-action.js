/**
 * refund purchase server action — lib/actions/admin/refund-purchase-action.js
 *
 * allows finance managers and administrators to issue full refunds on
 * fulfilled story or chapter purchases and synchronize local billing state.
 */

"use server"

import { revalidatePath } from "next/cache"
import Purchase from "@/lib/db/models/purchase"
import { refundPurchaseSchema } from "@/lib/admin/validation"
import { PERMISSIONS } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getStripe } from "@/lib/stripe/client"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * issues a refund via stripe when applicable and marks the purchase record refunded.
 */
export const refundPurchaseAction = createAction({
    requiredPermissions: [PERMISSIONS.ISSUE_REFUND],
    schema: refundPurchaseSchema,
    revalidationTags: [
        "finance",
        "purchases",
    ],
    errorMessage: "failed to issue refund. please check stripe configuration and try again.",
    handler: async ({ data }) => {
        const { purchaseId } = data

        const purchase = await Purchase.findById(purchaseId)
        if (!purchase) {
            throw new Error("purchase record not found")
        }

        if (purchase.status === "refunded") {
            throw new Error("this purchase has already been refunded")
        }

        if (purchase.status !== "fulfilled") {
            throw new Error("only fulfilled purchases can be refunded")
        }

        const intentId = purchase.stripePaymentIntentId || ""
        const isLiveStripeIntent =
            intentId.startsWith("pi_")
            && !intentId.startsWith("pi_pending_")
            && !intentId.startsWith("pi_seed_")

        if (isLiveStripeIntent) {
            const stripe = getStripe()
            try {
                await stripe.refunds.create({
                    payment_intent: intentId,
                })
            } catch (stripeError) {
                if (stripeError?.code !== "charge_already_refunded") {
                    throw new Error(stripeError?.message || "stripe refund failed")
                }
            }
        }

        purchase.status = "refunded"
        await purchase.save()

        revalidatePath(ROUTES.ADMIN_FINANCE)
        revalidatePath(ROUTES.ADMIN_ROOT)
        revalidatePath(ROUTES.WRITER_DASHBOARD)

        return actionSuccess("purchase refunded cleanly", {
            purchaseId: purchase._id.toString(),
            status: purchase.status,
        })
    },
})
