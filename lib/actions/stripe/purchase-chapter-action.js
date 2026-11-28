/**
 * purchase chapter server action — lib/actions/stripe/purchase-chapter-action.js
 *
 * initiates a stripe checkout session for a single chapter purchase.
 */

"use server"

import { getStripe } from "@/lib/stripe/client"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import Purchase from "@/lib/db/models/purchase"
import { purchaseChapterSchema } from "@/lib/stripe/validation"
import { createAction } from "@/lib/actions/create-action"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

const handlePurchaseChapter = createAction({
    allowedRoles: ["reader", "writer", "admin"],
    schema: purchaseChapterSchema,
    errorMessage: "failed to start chapter checkout. please try again.",
    handler: async ({ data, session }) => {
        const { chapterId } = data

        const chapter = await Chapter.findById(chapterId).lean()
        if (!chapter) {
            throw new Error("chapter not found")
        }

        if (chapter.isFree) {
            throw new Error("this chapter is already free")
        }

        const story = await Story.findById(chapter.story).lean()
        if (!story) {
            throw new Error("story not found")
        }

        const existing = await Purchase.findOne({
            user: session.userId,
            chapter: chapterId,
            purchaseType: "chapter",
            status: "fulfilled",
        })

        if (existing) {
            throw new Error("you already own this chapter")
        }

        const chapterPrice = typeof chapter.price === "number" && chapter.price > 0
            ? chapter.price
            : 0.50

        const amountCents = Math.round(chapterPrice * 100)
        const purchaseMonth = new Date().toISOString().slice(0, 7)

        const stripe = getStripe()

        const pendingPurchase = await Purchase.create({
            user: session.userId,
            story: chapter.story,
            chapter: chapterId,
            purchaseType: "chapter",
            amountPaid: amountCents,
            stripePaymentIntentId: `pi_pending_${Date.now()}_ch`,
            status: "pending",
            purchaseMonth,
        })

        const checkoutSession = await stripe.checkout.sessions.create({
            mode: "payment",
            payment_method_types: ["card"],
            line_items: [
                {
                    price_data: {
                        currency: "usd",
                        product_data: {
                            name: `${story.title} — Chapter ${chapter.chapterNumber}`,
                            description: chapter.title,
                        },
                        unit_amount: amountCents,
                    },
                    quantity: 1,
                },
            ],
            success_url: `${APP_URL}/purchase/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${APP_URL}/story/${story.slug}/chapter/${chapter.chapterNumber}`,
            metadata: {
                type: "chapter_purchase",
                userId: session.userId,
                storyId: chapter.story.toString(),
                chapterId: chapterId.toString(),
                purchaseId: pendingPurchase._id.toString(),
                purchaseMonth,
            },
        })

        return {
            redirectTo: checkoutSession.url,
        }
    },
})

/**
 * creates a stripe checkout session for a single chapter purchase.
 *
 * @param {FormData|Object} input — validated chapter purchase payload
 * @returns {Promise<Object|void>} unified error response or redirects to stripe
 */
export async function purchaseChapterAction(input) {
    return handlePurchaseChapter(input)
}
