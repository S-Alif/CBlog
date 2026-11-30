/**
 * report validation schemas and constants — lib/report/validation.js
 *
 * shared report threshold, reason options, and zod validation rules
 * used on both client forms and server actions.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

/* unique report count required to auto-flag content and unlock staff story review */
export const REPORT_ESCALATION_THRESHOLD = 5

/**
 * standardized report reasons offered to readers and writers.
 */
export const REPORT_REASONS = [
    {
        value: "plagiarism",
        label: "Plagiarism",
    },
    {
        value: "offensive",
        label: "Offensive content",
    },
    {
        value: "harassment",
        label: "Harassment",
    },
    {
        value: "spam",
        label: "Spam",
    },
    {
        value: "copyright",
        label: "Copyright violation",
    },
    {
        value: "misinformation",
        label: "Misinformation",
    },
    {
        value: "other",
        label: "Other",
    },
]

const reasonValues = REPORT_REASONS.map((item) => item.value)

/**
 * validation schema for submitting a content report.
 */
export const submitReportSchema = z.object({
    targetType: z.enum(["blog", "story"], {
        message: "invalid content type",
    }),
    targetId: objectIdSchema,
    reason: z.enum(reasonValues, {
        message: "please select a valid report reason",
    }),
    evidence: z
        .string()
        .trim()
        .min(10, { message: "please provide at least 10 characters explaining the issue" })
        .max(1500, { message: "explanation cannot exceed 1500 characters" }),
})

/**
 * validation schema for moderator/admin report resolution decisions.
 */
export const resolveReportSchema = z.object({
    targetType: z.enum(["blog", "story"]),
    targetId: objectIdSchema,
    decision: z.enum(["dismiss", "warn", "remove", "ban"], {
        message: "invalid moderation decision",
    }),
    note: z
        .string()
        .trim()
        .min(5, { message: "please enter a resolution note (at least 5 characters)" })
        .max(1000, { message: "resolution note cannot exceed 1000 characters" }),
})
