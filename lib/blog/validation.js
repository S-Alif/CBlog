/**
 * blog validation schemas — lib/blog/validation.js
 *
 * zod validation rules for creating and editing blog articles.
 * enforces content limits and external image url validation for seo.
 */

import { z } from "zod"

/**
 * validation schema for blog creation and updates.
 */
export const blogSchema = z.object({
    title: z
        .string()
        .min(3, { message: "title must be at least 3 characters" })
        .max(200, { message: "title cannot exceed 200 characters" })
        .trim(),
    content: z
        .string()
        .min(10, { message: "content is too short" }),
    excerpt: z
        .string()
        .max(300, { message: "excerpt cannot exceed 300 characters" })
        .trim()
        .optional()
        .or(z.literal("")),
    tags: z
        .string()
        .optional()
        .or(z.literal("")),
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
    actionType: z
        .enum(["draft", "publish", "submit"])
        .default("draft"),
})
