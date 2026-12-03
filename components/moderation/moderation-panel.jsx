/**
 * moderation panel — components/moderation/moderation-panel.jsx
 *
 * interactive control bar for staff reviewing submitted blog articles.
 * validates revision notes and rejection reasons on client with zod.
 */

"use client"

import { useState, useTransition } from "react"
import { revisionSchema, rejectSchema } from "@/lib/moderation/validation"
import { PERMISSIONS, hasPermission } from "@/lib/constants/roles"
import { approveBlogAction } from "@/lib/actions/moderation/approve-blog-action"
import { requestRevisionAction } from "@/lib/actions/moderation/request-revision-action"
import { rejectBlogAction } from "@/lib/actions/moderation/reject-blog-action"

/**
 * review control bar for article moderation.
 *
 * @param {Object} props — component props
 * @param {string} props.blogId — target blog identifier
 * @param {string} props.currentStatus — active moderation state
 * @param {string|string[]} [props.userRoles] — reviewer active roles
 * @param {string} [props.userRole] — reviewer primary role fallback
 * @returns {JSX.Element|null} moderation actions panel
 */
export default function ModerationPanel({
    blogId,
    currentStatus,
    userRoles,
    userRole,
}) {
    const activeRoles = userRoles || userRole
    const canSuggestEdits = hasPermission(activeRoles, PERMISSIONS.SUGGEST_BLOG_EDIT)
    const canModerate = hasPermission(activeRoles, PERMISSIONS.MODERATE_BLOG_QUEUE)
    const isStaff = canSuggestEdits || canModerate

    const [activeAction, setActiveAction] = useState(null)
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    if (!isStaff) {
        return null
    }

    /**
     * handles direct approval click using validated blogId payload.
     */
    function handleApprove() {
        setServerState(null)
        setFieldErrors({})
        startTransition(async () => {
            const response = await approveBlogAction({ blogId })
            if (response) {
                setServerState(response)
            }
        })
    }

    /**
     * validates revision notes on client before requesting edits.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleRevisionSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = revisionSchema.safeParse({
            revisionNote: formData.get("revisionNote")?.toString() || "",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await requestRevisionAction({
                ...parsed.data,
                blogId,
            })
            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    /**
     * validates rejection reason on client before rejecting article.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleRejectSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = rejectSchema.safeParse({
            reason: formData.get("reason")?.toString() || "",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await rejectBlogAction({
                ...parsed.data,
                blogId,
            })
            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
            {/* panel header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                    <h2 className="text-base font-semibold text-foreground">
                        Editorial & Moderation Controls
                    </h2>
                    <p className="text-xs text-muted">
                        Review article content against community guidelines and publishing standards.
                    </p>
                </div>

                {/* status indicator */}
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">
                        Status:
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium border bg-warning/10 text-warning border-warning/20 uppercase tracking-wider">
                        {currentStatus.replace("_", " ")}
                    </span>
                </div>
            </div>

            {/* server error alert */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* action buttons toolbar */}
            <div className="flex flex-wrap items-center gap-3">
                {/* direct approval button for mods and admins */}
                {canModerate && (
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={handleApprove}
                        className="rounded-lg bg-success px-5 py-2.5 text-xs font-semibold text-white hover:bg-success/90 transition-colors disabled:opacity-50"
                    >
                        {isPending ? "Processing..." : "✓ Approve & Publish"}
                    </button>
                )}

                {/* request revision toggle button */}
                <button
                    type="button"
                    onClick={() => {
                        setFieldErrors({})
                        setActiveAction(activeAction === "revision" ? null : "revision")
                    }}
                    className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs font-semibold text-warning hover:bg-warning/20 transition-colors"
                >
                    ✎ Request Revisions
                </button>

                {/* reject submission toggle button */}
                {canModerate && (
                    <button
                        type="button"
                        onClick={() => {
                            setFieldErrors({})
                            setActiveAction(activeAction === "reject" ? null : "reject")
                        }}
                        className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition-colors"
                    >
                        ✕ Reject Submission
                    </button>
                )}
            </div>

            {/* request revisions form panel */}
            {activeAction === "revision" && (
                <form
                    onSubmit={handleRevisionSubmit}
                    noValidate
                    className="rounded-lg border border-warning/20 bg-warning/5 p-4 space-y-3"
                >
                    <div className="space-y-1">
                        <label
                            htmlFor="revisionNote"
                            className="block text-xs font-medium text-foreground"
                        >
                            Revision Notes & Suggestions for the Author
                        </label>
                        <p className="text-[11px] text-muted">
                            Explain clearly what needs to be changed before this article can be approved.
                        </p>
                    </div>

                    <textarea
                        id="revisionNote"
                        name="revisionNote"
                        rows={3}
                        required
                        placeholder="e.g. Please format the code blocks properly and expand on the conclusion..."
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none resize-none"
                    />

                    {fieldErrors?.revisionNote && (
                        <p className="text-xs text-destructive">
                            {fieldErrors.revisionNote[0]}
                        </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-lg bg-warning px-4 py-2 text-xs font-semibold text-black hover:bg-warning/90 transition-colors disabled:opacity-50"
                        >
                            {isPending ? "Submitting..." : "Send Revision Request"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveAction(null)}
                            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* reject submission form panel */}
            {activeAction === "reject" && canModerate && (
                <form
                    onSubmit={handleRejectSubmit}
                    noValidate
                    className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 space-y-3"
                >
                    <div className="space-y-1">
                        <label
                            htmlFor="reason"
                            className="block text-xs font-medium text-foreground"
                        >
                            Reason for Rejection
                        </label>
                        <p className="text-[11px] text-muted">
                            Provide the formal reason for rejecting this submission (e.g. offensive content, spam, policy violation).
                        </p>
                    </div>

                    <textarea
                        id="reason"
                        name="reason"
                        rows={3}
                        required
                        placeholder="e.g. Content violates platform terms on plagiarism or promotional spam..."
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-destructive focus:outline-none resize-none"
                    />

                    {fieldErrors?.reason && (
                        <p className="text-xs text-destructive">
                            {fieldErrors.reason[0]}
                        </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-lg bg-destructive px-4 py-2 text-xs font-semibold text-white hover:bg-destructive/90 transition-colors disabled:opacity-50"
                        >
                            {isPending ? "Rejecting..." : "Confirm Rejection"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveAction(null)}
                            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </div>
    )
}
