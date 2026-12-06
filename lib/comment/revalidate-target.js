/**
 * comment path revalidation helper — lib/comment/revalidate-target.js
 *
 * resolves target blog/story slug and invalidates reader + moderation routes
 * after comment creation, editing, deletion, flagging, or staff moderation.
 */

import "server-only"
import { revalidatePath } from "next/cache"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import { ROUTES } from "@/lib/constants/routes"

/**
 * revalidates the public target page and operations comment queues.
 *
 * @param {"blog"|"story"} targetType — content type
 * @param {string} targetId — target document id
 * @returns {Promise<void>}
 */
export async function revalidateCommentTarget(targetType, targetId) {
    const TargetModel = targetType === "blog" ? Blog : Story
    const targetDoc = await TargetModel.findById(targetId)
        .select("slug")
        .lean()

    if (targetDoc?.slug) {
        const publicPath = targetType === "blog"
            ? `/blog/${targetDoc.slug}`
            : `/story/${targetDoc.slug}`
        revalidatePath(publicPath)
    }

    revalidatePath(ROUTES.ADMIN_COMMENTS)
    revalidatePath(ROUTES.ADMIN_ROOT)
}
