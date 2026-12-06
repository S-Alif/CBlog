/**
 * comment validation schemas — lib/comment/validation.js
 *
 * zod schemas shared between client forms and comment server actions.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

export const COMMENT_MAX_DEPTH = 3

export const createCommentSchema = z.object({
    targetType: z.enum([
        "blog",
        "story",
    ]),
    targetId: objectIdSchema,
    parentCommentId: z
        .union([
            objectIdSchema,
            z.literal(""),
            z.null(),
        ])
        .optional()
        .transform((value) => (value ? value : null)),
    content: z
        .string()
        .trim()
        .min(2, { message: "comment must be at least 2 characters" })
        .max(2000, { message: "comment cannot exceed 2000 characters" }),
})

export const updateCommentSchema = z.object({
    commentId: objectIdSchema,
    content: z
        .string()
        .trim()
        .min(2, { message: "comment must be at least 2 characters" })
        .max(2000, { message: "comment cannot exceed 2000 characters" }),
})

export const commentIdSchema = z.object({
    commentId: objectIdSchema,
})

export const moderateCommentSchema = z.object({
    commentId: objectIdSchema,
    decision: z.enum([
        "hide",
        "restore",
        "clear_flags",
    ]),
    note: z
        .string()
        .trim()
        .max(300, { message: "moderation note cannot exceed 300 characters" })
        .optional()
        .default(""),
})
