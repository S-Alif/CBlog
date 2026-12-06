/**
 * comment moderation action panel — components/admin/comment-moderation-controls.jsx
 *
 * moderator and administrator buttons inside /admin/comments to hide, restore,
 * clear flags on, or permanently delete reader comments.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import { useRouter } from "next/navigation"
import { moderateCommentAction } from "@/lib/actions/comment/moderate-comment-action"
import { deleteCommentAction } from "@/lib/actions/comment/delete-comment-action"

/**
 * renders moderation buttons for a single comment row in /admin/comments.
 *
 * @param {Object} props — control props
 * @param {string} props.commentId — target comment identifier
 * @param {string} props.status — current status ("visible"|"hidden")
 * @param {number} props.flagCount — community flag count
 * @returns {JSX.Element} moderation action controls
 */
export default function CommentModerationControls({
    commentId,
    status,
    flagCount,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [note, setNote] = useState("")
    const [errorMessage, setErrorMessage] = useState("")

    /**
     * invokes moderateCommentAction with the chosen enforcement decision.
     *
     * @param {"hide"|"restore"|"clear_flags"} decision — moderation decision key
     */
    function handleDecision(decision) {
        setErrorMessage("")
        startTransition(async () => {
            const response = await moderateCommentAction({
                commentId,
                decision,
                note,
            })

            if (response?.success) {
                setNote("")
                router.refresh()
            } else {
                setErrorMessage(response?.message || "moderation action failed")
            }
        })
    }

    /**
     * permanently deletes or soft-removes the comment via deleteCommentAction.
     */
    function handleDelete() {
        setErrorMessage("")
        startTransition(async () => {
            const response = await deleteCommentAction({ commentId })
            if (response?.success) {
                router.refresh()
            } else {
                setErrorMessage(response?.message || "delete failed")
            }
        })
    }

    return (
        <div className="pt-3 border-t border-border space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
                {status === "visible" && (
                    <input
                        type="text"
                        maxLength={300}
                        value={note}
                        disabled={isPending}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Optional moderation note..."
                        aria-label="Optional moderation note"
                        className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                )}

                <div className="flex flex-wrap items-center gap-2">
                    {status === "visible" ? (
                        <>
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleDecision("hide")}
                                className="rounded-lg border border-warning/35 bg-warning/10 px-3 py-1.5 text-xs font-semibold text-warning hover:bg-warning/20 disabled:opacity-50 cursor-pointer"
                            >
                                Hide Comment
                            </button>

                            {flagCount > 0 && (
                                <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => handleDecision("clear_flags")}
                                    className="rounded-lg border border-success/35 bg-success/10 px-3 py-1.5 text-xs font-semibold text-success hover:bg-success/20 disabled:opacity-50 cursor-pointer"
                                >
                                    Clear Flags
                                </button>
                            )}
                        </>
                    ) : (
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDecision("restore")}
                            className="rounded-lg border border-success/35 bg-success/10 px-3 py-1.5 text-xs font-semibold text-success hover:bg-success/20 disabled:opacity-50 cursor-pointer"
                        >
                            Restore Comment
                        </button>
                    )}

                    <button
                        type="button"
                        disabled={isPending}
                        onClick={handleDelete}
                        className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50 cursor-pointer"
                    >
                        Remove
                    </button>
                </div>
            </div>

            {errorMessage && (
                <p
                    role="alert"
                    className="text-xs text-destructive"
                >
                    {errorMessage}
                </p>
            )}
        </div>
    )
}
