/**
 * shared validation schemas — lib/validation/common.js
 *
 * reusable primitive schemas for ids and shared inputs.
 */

import { z } from "zod"

/**
 * validates a 24-character mongodb objectid hex string.
 */
export const objectIdSchema = z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, { message: "invalid identifier format" })
