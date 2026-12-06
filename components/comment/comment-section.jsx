/**
 * threaded comment discussion section — components/comment/comment-section.jsx
 *
 * interactive client component rendering nested reader comments, replies,
 * inline editing, soft/hard deletion, and community moderation flagging.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
    createCommentSchema,
    updateCommentSchema,
} from "@/lib/comment/validation"
import { createCommentAction } from "@/lib/actions/comment/create-comment-action"
import { updateCommentAction } from "@/lib/actions/comment/update-comment-action"
import { deleteCommentAction } from "@/lib/actions/comment/delete-comment-action"
import { flagCommentAction } from "@/lib/actions/comment/flag-comment-action"
import { formatShortDate } from "@/lib/utils/format"

/**
 * renders reusable inline composer for posting a new root comment or nested reply.
 *
 * @param {Object} props — composer props
 * @param {"blog"|"story"} props.targetType — target content type
 * @param {string} props.targetId — target content id
 * @param {string|null} [props.parentCommentId=null] — optional parent comment id for replies
 * @param {string} props.placeholder — input placeholder copy
 * @param {string} props.submitLabel — submit button label
 * @param {Function} [props.onSuccess] — optional callback fired after post succeeds
 * @param {Function} [props.onCancel] — optional cancel handler for reply drawers
 * @returns {JSX.Element} comment submission form
 */
function CommentComposerForm({
    targetType,
    targetId,
    parentCommentId = null,
    placeholder,
    submitLabel,
    onSuccess,
    onCancel,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [content, setContent] = useState("")
    const [errorMessage, setErrorMessage] = useState("")

    /**
     * validates and posts comment or reply to server action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setErrorMessage("")

        const parsed = createCommentSchema.safeParse({
            targetType,
            targetId,
            parentCommentId,
            content,
        })

        if (!parsed.success) {
            const firstIssue = parsed.error.issues?.[0]?.message || "please write a valid comment"
            setErrorMessage(firstIssue)
            return
        }

        startTransition(async () => {
            const response = await createCommentAction(parsed.data)
            if (response?.success) {
                setContent("")
                router.refresh()
                if (onSuccess) {
                    onSuccess()
                }
            } else {
                setErrorMessage(response?.message || "failed to post comment")
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="space-y-2.5"
        >
            <textarea
                rows={parentCommentId ? 2 : 3}
                maxLength={2000}
                value={content}
                disabled={isPending}
                onChange={(event) => setContent(event.target.value)}
                placeholder={placeholder}
                aria-label={parentCommentId ? "Write a reply" : "Write a comment"}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors resize-y"
            />

            {errorMessage && (
                <p
                    role="alert"
                    className="text-xs text-destructive"
                >
                    {errorMessage}
                </p>
            )}

            <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-muted">
                    {content.trim().length} / 2000
                </span>

                <div className="flex items-center gap-2">
                    {onCancel && (
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={onCancel}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                    )}

                    <button
                        type="submit"
                        disabled={isPending || content.trim().length < 2}
                        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
                    >
                        {isPending ? "Posting..." : submitLabel}
                    </button>
                </div>
            </div>
        </form>
    )
}

/**
 * renders a single comment card along with recursive threaded replies.
 *
 * @param {Object} props — node props
 * @param {Object} props.comment — serialized comment tree node
 * @param {"blog"|"story"} props.targetType — parent content type
 * @param {string} props.targetId — parent content id
 * @param {boolean} props.canComment — true when viewer can post replies
 * @param {boolean} props.canFlag — true when viewer can flag abusive comments
 * @param {boolean} props.canModerate — true when viewer can delete any comment
 * @returns {JSX.Element} single comment branch
 */
function CommentNode({
    comment,
    targetType,
    targetId,
    canComment,
    canFlag,
    canModerate,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [isReplying, setIsReplying] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
    const [editText, setEditText] = useState(comment.content)
    const [hasFlagged, setHasFlagged] = useState(Boolean(comment.hasViewerFlagged))
    const [actionError, setActionError] = useState("")

    const authorHandle = comment.author?.username || comment.author?.id
    const isVisible = comment.status === "visible"

    /**
     * validates and persists comment edits via updateCommentAction.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSaveEdit(event) {
        event.preventDefault()
        setActionError("")

        const parsed = updateCommentSchema.safeParse({
            commentId: comment.id,
            content: editText,
        })

        if (!parsed.success) {
            const firstIssue = parsed.error.issues?.[0]?.message || "invalid comment content"
            setActionError(firstIssue)
            return
        }

        startTransition(async () => {
            const response = await updateCommentAction(parsed.data)
            if (response?.success) {
                setIsEditing(false)
                router.refresh()
            } else {
                setActionError(response?.message || "failed to update comment")
            }
        })
    }

    /**
     * executes delete/soft-delete for the comment.
     */
    function handleConfirmDelete() {
        setActionError("")

        startTransition(async () => {
            const response = await deleteCommentAction({ commentId: comment.id })
            if (response?.success) {
                setIsConfirmingDelete(false)
                router.refresh()
            } else {
                setActionError(response?.message || "failed to delete comment")
            }
        })
    }

    /**
     * flags the comment for moderator triage.
     */
    function handleFlagComment() {
        setActionError("")

        startTransition(async () => {
            const response = await flagCommentAction({ commentId: comment.id })
            if (response?.success) {
                setHasFlagged(true)
                router.refresh()
            } else {
                setActionError(response?.message || "failed to flag comment")
            }
        })
    }

    return (
        <div className="space-y-3">
            {/* individual comment card */}
            <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3">
                {!isVisible ? (
                    <p className="text-xs italic text-muted">
                        {comment.status === "hidden"
                            ? "This comment was hidden by moderation."
                            : "This comment was removed."}
                    </p>
                ) : (
                    <>
                        {/* comment author header */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-elevated border border-border text-[11px] font-serif font-bold text-accent shrink-0">
                                    {comment.author?.name?.[0]?.toUpperCase() || "M"}
                                </span>

                                {authorHandle ? (
                                    <Link
                                        href={`/profile/${authorHandle}`}
                                        className="text-xs font-semibold text-foreground hover:text-accent transition-colors truncate"
                                    >
                                        {comment.author.name}
                                    </Link>
                                ) : (
                                    <span className="text-xs font-semibold text-foreground">
                                        {comment.author?.name || "Member"}
                                    </span>
                                )}

                                {comment.isContentAuthor && (
                                    <span className="inline-flex items-center px-2 py-0.2 rounded text-[10px] font-semibold uppercase tracking-wider border border-brass/35 bg-brass-surface text-brass">
                                        Author
                                    </span>
                                )}

                                <span className="text-[11px] text-muted">
                                    {formatShortDate(comment.createdAt)}
                                    {comment.isEdited ? " (edited)" : ""}
                                </span>
                            </div>
                        </div>

                        {/* inline edit mode or rendered body */}
                        {isEditing ? (
                            <form
                                onSubmit={handleSaveEdit}
                                className="space-y-2.5"
                            >
                                <textarea
                                    rows={3}
                                    maxLength={2000}
                                    value={editText}
                                    disabled={isPending}
                                    onChange={(event) => setEditText(event.target.value)}
                                    aria-label="Edit comment text"
                                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                                />
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={() => {
                                            setIsEditing(false)
                                            setEditText(comment.content)
                                            setActionError("")
                                        }}
                                        className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isPending || editText.trim().length < 2}
                                        className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                                    >
                                        {isPending ? "Saving..." : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <p className="text-sm text-foreground-secondary leading-relaxed whitespace-pre-line break-words">
                                {comment.content}
                            </p>
                        )}

                        {actionError && (
                            <p
                                role="alert"
                                className="text-xs text-destructive"
                            >
                                {actionError}
                            </p>
                        )}

                        {/* action controls */}
                        {!isEditing && (
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                                {canComment && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsReplying((open) => !open)
                                            setActionError("")
                                        }}
                                        className="font-medium text-muted hover:text-accent transition-colors cursor-pointer"
                                    >
                                        {isReplying ? "Close Reply" : "Reply"}
                                    </button>
                                )}

                                {comment.isOwner && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsEditing(true)
                                            setEditText(comment.content)
                                            setActionError("")
                                        }}
                                        className="font-medium text-muted hover:text-foreground transition-colors cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                )}

                                {(comment.isOwner || canModerate) && (
                                    isConfirmingDelete ? (
                                        <span className="inline-flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={isPending}
                                                onClick={handleConfirmDelete}
                                                className="font-semibold text-destructive hover:underline cursor-pointer"
                                            >
                                                {isPending ? "Deleting..." : "Confirm Delete"}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isPending}
                                                onClick={() => setIsConfirmingDelete(false)}
                                                className="text-muted hover:text-foreground cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setIsConfirmingDelete(true)}
                                            className="font-medium text-muted hover:text-destructive transition-colors cursor-pointer"
                                        >
                                            Delete
                                        </button>
                                    )
                                )}

                                {canFlag && !comment.isOwner && (
                                    hasFlagged ? (
                                        <span className="text-warning font-medium">
                                            ⚑ Flagged
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={isPending}
                                            onClick={handleFlagComment}
                                            className="font-medium text-muted hover:text-warning transition-colors cursor-pointer ml-auto"
                                        >
                                            ⚑ Flag
                                        </button>
                                    )
                                )}
                            </div>
                        )}
                    </>
                )}

                {/* inline nested reply form */}
                {isReplying && isVisible && canComment && (
                    <div className="pt-3 border-t border-border">
                        <CommentComposerForm
                            targetType={targetType}
                            targetId={targetId}
                            parentCommentId={comment.id}
                            placeholder={`Reply to ${comment.author?.name || "this comment"}...`}
                            submitLabel="Post Reply"
                            onSuccess={() => setIsReplying(false)}
                            onCancel={() => setIsReplying(false)}
                        />
                    </div>
                )}
            </div>

            {/* nested replies branch */}
            {comment.replies?.length > 0 && (
                <div className="ml-3 sm:ml-6 pl-3.5 sm:pl-5 border-l-2 border-border space-y-3">
                    {comment.replies.map((replyNode) => (
                        <CommentNode
                            key={replyNode.id}
                            comment={replyNode}
                            targetType={targetType}
                            targetId={targetId}
                            canComment={canComment}
                            canFlag={canFlag}
                            canModerate={canModerate}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

/**
 * full threaded discussion module rendered on blog and story pages.
 *
 * @param {Object} props — section props
 * @param {"blog"|"story"} props.targetType — parent content category
 * @param {string} props.targetId — parent document id
 * @param {string} props.redirectPath — relative url used in login redirect links
 * @param {number} props.initialTotalCount — total visible comments count
 * @param {Array<Object>} props.initialThreads — nested comment tree from server query
 * @param {boolean} props.isLoggedIn — true when visitor has an active account session
 * @param {boolean} props.canComment — true when active roles include CREATE_COMMENT
 * @param {boolean} props.canFlag — true when active roles include CREATE_REPORT
 * @param {boolean} props.canModerate — true when active roles include MODERATE_COMMENTS
 * @returns {JSX.Element} threaded comment section
 */
export default function CommentSection({
    targetType,
    targetId,
    redirectPath,
    initialTotalCount,
    initialThreads,
    isLoggedIn,
    canComment,
    canFlag,
    canModerate,
}) {
    return (
        <section
            id="comments"
            className="border-t-2 border-foreground/85 pt-6 space-y-6"
        >
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Community Discussion
                    </span>
                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                        Reader Comments ({initialTotalCount})
                    </h2>
                </div>

                <span className="text-xs text-muted">
                    Threaded replies · Be thoughtful and constructive
                </span>
            </div>

            {/* top-level comment composer or guest call-to-action */}
            {!isLoggedIn ? (
                <div className="rounded-xl border border-border bg-surface-elevated/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-muted">
                        Sign in to join the reader discussion or reply to existing threads.
                    </p>
                    <Link
                        href={`/login?next=${encodeURIComponent(redirectPath)}`}
                        className="shrink-0 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors text-center"
                    >
                        Sign In to Comment
                    </Link>
                </div>
            ) : canComment ? (
                <div className="rounded-xl border border-border bg-surface p-5">
                    <CommentComposerForm
                        targetType={targetType}
                        targetId={targetId}
                        placeholder="Share your thoughts with the author and fellow readers..."
                        submitLabel="Post Comment"
                    />
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-surface p-4 text-xs text-muted">
                    Your current operations role does not include community commenting permissions.
                </div>
            )}

            {/* threaded comment list */}
            {initialThreads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted">
                    No comments yet. Start the discussion above!
                </div>
            ) : (
                <div className="space-y-4">
                    {initialThreads.map((threadRoot) => (
                        <CommentNode
                            key={threadRoot.id}
                            comment={threadRoot}
                            targetType={targetType}
                            targetId={targetId}
                            canComment={canComment}
                            canFlag={canFlag}
                            canModerate={canModerate}
                        />
                    ))}
                </div>
            )}
        </section>
    )
}
