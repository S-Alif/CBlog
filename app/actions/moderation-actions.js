/**
 * moderation server actions — app/actions/moderation-actions.js
 *
 * handles blog approval, revision requests, and rejections.
 * verifies staff role permissions before mutating publication status.
 */

"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import {
    requireAuth,
    requirePermission,
    hasPermission,
    PERMISSIONS,
} from "@/lib/auth/permissions"

/**
 * approves a pending blog article and publishes it live.
 * restricted to moderators and administrators.
 *
 * @param {string} blogId — target blog identifier
 * @returns {Promise<Object>} status result
 */
export async function approveBlogAction(blogId) {
    await requirePermission(PERMISSIONS.MODERATE_BLOG_QUEUE)

    try {
        await connectToDatabase()

        const blog = await Blog.findById(blogId)

        if (!blog) {
            return {
                message: "article not found",
            }
        }

        blog.status = "published"
        blog.revisionNote = ""

        /* set initial publication date if first time published */
        if (!blog.publishedAt) {
            blog.publishedAt = new Date()
        }

        await blog.save()

        revalidatePath("/admin/moderation")
        revalidatePath(`/blog/${blog.slug}`)
        revalidatePath("/write/my-blogs")
        revalidatePath("/")

    } catch (error) {
        console.error("approve blog error:", error)
        return {
            message: "failed to approve article. please try again.",
        }
    }

    redirect("/admin/moderation")
}

/**
 * requests revisions on a blog post with feedback notes.
 * accessible to editors, moderators, and administrators.
 *
 * @param {string} blogId — target blog identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form payload containing revision feedback
 * @returns {Promise<Object>} status result or validation error
 */
export async function requestRevisionAction(blogId, previousState, formData) {
    const session = await requireAuth()
    const canSuggest = hasPermission(session.role, PERMISSIONS.SUGGEST_BLOG_EDIT)
    const canModerate = hasPermission(session.role, PERMISSIONS.MODERATE_BLOG_QUEUE)

    if (!canSuggest && !canModerate) {
        redirect("/unauthorized")
    }

    const revisionNote = formData.get("revisionNote")?.toString().trim()

    if (!revisionNote || revisionNote.length < 5) {
        return {
            errors: {
                revisionNote: ["please provide detailed feedback (at least 5 characters)"],
            },
        }
    }

    try {
        await connectToDatabase()

        const blog = await Blog.findById(blogId)

        if (!blog) {
            return {
                message: "article not found",
            }
        }

        blog.status = "needs_revision"
        blog.revisionNote = revisionNote

        await blog.save()

        revalidatePath("/admin/moderation")
        revalidatePath(`/admin/moderation/${blogId}`)
        revalidatePath("/write/my-blogs")

    } catch (error) {
        console.error("request revision error:", error)
        return {
            message: "failed to request revisions. please try again.",
        }
    }

    redirect("/admin/moderation")
}

/**
 * rejects a blog article submission with a stated reason.
 * restricted to moderators and administrators.
 *
 * @param {string} blogId — target blog identifier
 * @param {Object} previousState — previous state from useActionState
 * @param {FormData} formData — form payload containing rejection reason
 * @returns {Promise<Object>} status result or validation error
 */
export async function rejectBlogAction(blogId, previousState, formData) {
    await requirePermission(PERMISSIONS.MODERATE_BLOG_QUEUE)

    const reason = formData.get("reason")?.toString().trim()

    if (!reason || reason.length < 5) {
        return {
            errors: {
                reason: ["please provide a clear rejection reason (at least 5 characters)"],
            },
        }
    }

    try {
        await connectToDatabase()

        const blog = await Blog.findById(blogId)

        if (!blog) {
            return {
                message: "article not found",
            }
        }

        blog.status = "rejected"
        blog.revisionNote = reason

        await blog.save()

        revalidatePath("/admin/moderation")
        revalidatePath(`/admin/moderation/${blogId}`)
        revalidatePath("/write/my-blogs")

    } catch (error) {
        console.error("reject blog error:", error)
        return {
            message: "failed to reject article. please try again.",
        }
    }

    redirect("/admin/moderation")
}
