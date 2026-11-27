/**
 * story validation schemas — lib/story/validation.js
 *
 * zod validation rules for stories and serialized chapters.
 */

import { z } from "zod"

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
    chapterNumber: z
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
