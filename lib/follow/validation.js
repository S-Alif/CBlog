/**
 * follow system validation schemas — lib/follow/validation.js
 *
 * zod schemas validating follow and unfollow mutations cleanly across ui and server actions.
 */

import { z } from "zod"
import { objectIdSchema } from "@/lib/validation/common"

export const toggleFollowSchema = z.object({
    targetUserId: objectIdSchema,
})
