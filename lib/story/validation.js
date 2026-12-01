/**
 * story validation schemas — lib/story/validation.js
 *
 * zod validation rules for stories, serialized chapters, and pricing configs.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

/**
 * validation schema for story details and metadata.
 */
export const storySchema = z.object({
    title: z
        .string()
        .min(3, { message: "title must be at least 3 characters" })
        .max(200, { message: "title cannot exceed 200 characters" })
        .trim(),
    synopsis: z
        .string()
        .min(10, { message: "synopsis must be at least 10 characters" })
        .max(2000, { message: "synopsis cannot exceed 2000 characters" })
        .trim(),
    genres: z
        .string()
        .optional()
        .or(z.literal("")),
    isFreePreview: z
        .boolean()
        .default(false),
    isPlatformStory: z
        .boolean()
        .optional()
        .default(false),
    isFeatured: z
        .boolean()
        .optional()
        .default(false),
    metaTitle: z
        .string()
        .max(100, { message: "meta title cannot exceed 100 characters" })
        .trim()
        .optional()
        .or(z.literal("")),
    metaDescription: z
        .string()
        .max(200, { message: "meta description cannot exceed 200 characters" })
        .trim()
        .optional()
        .or(z.literal("")),
    shareImage: z
        .string()
        .url({ message: "share image must be a valid external http or https url" })
        .trim()
        .optional()
        .or(z.literal("")),
    status: z
        .enum(["draft", "published", "archived"])
        .default("draft"),
})

/**
 * validation schema for creating or updating a chapter.
 */
export const chapterSchema = z.object({
    title: z
        .string()
        .min(2, { message: "chapter title must be at least 2 characters" })
        .max(200, { message: "chapter title cannot exceed 200 characters" })
        .trim(),
    chapterNumber: z.coerce
        .number()
        .int({ message: "chapter number must be an integer" })
        .min(1, { message: "chapter number must be at least 1" }),
    content: z
        .string()
        .min(10, { message: "chapter text is too short" }),
    isFree: z
        .boolean()
        .default(false),
    status: z
        .enum(["draft", "published"])
        .default("published"),
})

/**
 * validation schema for updating story pricing and free preview settings.
 */
export const storyPricingSchema = z.object({
    isFreePreview: z
        .boolean()
        .default(false),
    isPlatformStory: z
        .boolean()
        .optional()
        .default(false),
    isFeatured: z
        .boolean()
        .optional()
        .default(false),
    defaultChapterPrice: z.coerce
        .number()
        .min(0.15, { message: "chapter price must be at least $0.15" })
        .max(5, { message: "chapter price cannot exceed $5.00" }),
    discountPercent: z.coerce
        .number()
        .int({ message: "discount percentage must be a whole number" })
        .min(0, { message: "discount cannot be negative" })
        .max(50, { message: "discount cannot exceed 50%" }),
    applyToAllChapters: z
        .boolean()
        .default(false),
})

/**
 * validation schema for admin platform story / featured pick toggles.
 */
export const adminStoryIdSchema = z.object({
    storyId: objectIdSchema,
})
