/**
 * moderation validation schemas — lib/moderation/validation.js
 *
 * zod schemas for blog approval, revision requests, and rejections.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

/**
 * validation schema for requesting revisions on a blog post.
 */
export const revisionSchema = z.object({
    revisionNote: z
        .string()
        .trim()
        .min(5, { message: "please provide detailed feedback (at least 5 characters)" })
        .max(1000, { message: "revision note cannot exceed 1000 characters" }),
})

/**
 * validation schema for rejecting a blog submission.
 */
export const rejectSchema = z.object({
    reason: z
        .string()
        .trim()
        .min(5, { message: "please provide a clear rejection reason (at least 5 characters)" })
        .max(1000, { message: "rejection reason cannot exceed 1000 characters" }),
})

/**
 * validation schema for approving a blog by id.
 */
export const approveBlogSchema = z.object({
    blogId: objectIdSchema,
})
