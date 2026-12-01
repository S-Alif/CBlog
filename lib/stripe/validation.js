/**
 * stripe payment validation schemas — lib/stripe/validation.js
 *
 * zod validation rules for story purchases, chapter purchases, and coupons.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

/**
 * validation schema for purchasing a full story with an optional coupon.
 */
export const purchaseStorySchema = z.object({
    storyId: objectIdSchema,
    couponCode: z
        .string()
        .trim()
        .toUpperCase()
        .max(20, { message: "coupon code cannot exceed 20 characters" })
        .optional()
        .default(""),
})

/**
 * validation schema for purchasing a single chapter.
 */
export const purchaseChapterSchema = z.object({
    chapterId: objectIdSchema,
})

/**
 * validation schema for validating a coupon code preview.
 */
export const validateCouponSchema = z.object({
    storyId: objectIdSchema,
    couponCode: z
        .string()
        .trim()
        .toUpperCase()
        .min(1, { message: "coupon code is required" })
        .max(20, { message: "coupon code cannot exceed 20 characters" }),
})

/**
 * validation schema for redeeming one monthly subscription slot on a story.
 */
export const unlockStorySlotSchema = z.object({
    storyId: objectIdSchema,
})
