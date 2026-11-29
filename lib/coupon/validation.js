/**
 * coupon validation schemas — lib/coupon/validation.js
 *
 * zod rules for creating, updating, toggling, and deleting story coupons.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

/**
 * validation schema for writer coupon form fields.
 * shared between client form and server actions.
 */
export const couponFormSchema = z.object({
    code: z
        .string()
        .trim()
        .toUpperCase()
        .min(4, { message: "coupon code must be at least 4 characters" })
        .max(20, { message: "coupon code cannot exceed 20 characters" })
        .regex(/^[A-Z0-9_-]+$/, {
            message: "code can only contain letters, numbers, dashes, and underscores",
        }),
    discountPercent: z.coerce
        .number()
        .int({ message: "discount must be a whole number" })
        .min(1, { message: "discount must be at least 1%" })
        .max(99, { message: "discount cannot exceed 99%" }),
    expiresAt: z
        .string()
        .trim()
        .optional()
        .or(z.literal("")),
    isActive: z
        .boolean()
        .default(true),
})

/**
 * schema for toggling or deleting a story coupon by story id.
 */
export const couponStoryIdSchema = z.object({
    storyId: objectIdSchema,
})
