/**
 * admin governance validation schemas — lib/admin/validation.js
 *
 * zod input schemas for user role assignment, temporary role grants,
 * user warnings/bans, and payment refund actions.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"
import {
    ROLES,
    STAFF_ROLES,
} from "@/lib/constants/roles"

const VALID_ROLE_VALUES = Object.values(ROLES)

export const assignUserRolesSchema = z.object({
    userId: objectIdSchema,
    roles: z
        .array(z.enum(VALID_ROLE_VALUES))
        .min(1, { message: "select at least one role" }),
})

export const grantTemporaryRoleSchema = z.object({
    userId: objectIdSchema,
    role: z.enum(STAFF_ROLES, {
        message: "select a valid temporary operations role",
    }),
    durationDays: z.coerce
        .number()
        .int()
        .min(1, { message: "duration must be at least 1 day" })
        .max(90, { message: "temporary grant cannot exceed 90 days" }),
    reason: z
        .string()
        .trim()
        .min(3, { message: "provide a brief reason (min 3 characters)" })
        .max(300, { message: "reason cannot exceed 300 characters" }),
})

export const revokeTemporaryRoleSchema = z.object({
    userId: objectIdSchema,
    role: z.enum(VALID_ROLE_VALUES),
})

export const warnUserSchema = z.object({
    userId: objectIdSchema,
    reason: z
        .string()
        .trim()
        .min(5, { message: "warning note must be at least 5 characters" })
        .max(500, { message: "warning note cannot exceed 500 characters" }),
})

export const toggleUserBanSchema = z
    .object({
        userId: objectIdSchema,
        action: z.enum(["ban", "unban"]),
        reason: z
            .string()
            .trim()
            .max(500, { message: "reason cannot exceed 500 characters" })
            .optional()
            .default(""),
    })
    .superRefine((payload, ctx) => {
        if (payload.action === "ban" && payload.reason.length < 5) {
            ctx.addIssue({
                code: "custom",
                path: ["reason"],
                message: "provide a suspension reason (min 5 characters)",
            })
        }
    })

export const refundPurchaseSchema = z.object({
    purchaseId: objectIdSchema,
})
