/**
 * report validation schemas — lib/report/validation.js
 *
 * zod schemas for submitting and resolving reports, backed by
 * shared report constants in lib/constants/report.js.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"
import {
    REPORT_DECISIONS,
    REPORT_ESCALATION_THRESHOLD,
    REPORT_REASON_VALUES,
    REPORT_REASONS,
    REPORT_TARGET_TYPES,
} from "@/lib/constants/report"

export {
    REPORT_ESCALATION_THRESHOLD,
    REPORT_REASONS,
}

/**
 * validation schema for submitting a content report.
 */
export const submitReportSchema = z.object({
    targetType: z.enum(REPORT_TARGET_TYPES, {
        message: "invalid content type",
    }),
    targetId: objectIdSchema,
    reason: z.enum(REPORT_REASON_VALUES, {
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
    targetType: z.enum(REPORT_TARGET_TYPES),
    targetId: objectIdSchema,
    decision: z.enum(REPORT_DECISIONS, {
        message: "invalid moderation decision",
    }),
    note: z
        .string()
        .trim()
        .min(5, { message: "please enter a resolution note (at least 5 characters)" })
        .max(1000, { message: "resolution note cannot exceed 1000 characters" }),
})
