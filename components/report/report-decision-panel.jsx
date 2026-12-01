/**
 * report decision panel — components/report/report-decision-panel.jsx
 *
 * moderator and administrator control bar for resolving reported content:
 * dismiss flag, warn author, remove content, or ban author.
 */

"use client"

import { useState, useTransition } from "react"
import { resolveReportSchema } from "@/lib/report/validation"
import { PERMISSIONS, hasPermission } from "@/lib/constants/roles"
import { resolveReportAction } from "@/lib/actions/report/resolve-report-action"

/**
 * decision metadata configuration for action choices.
 */
const DECISION_OPTIONS = [
    {
        id: "dismiss",
        label: "✓ Dismiss Flag",
        title: "Dismiss Reports & Clear Flag",
        description: "Content complies with guidelines. Resets open flags without penalizing the author.",
        buttonClass: "border border-success/30 bg-success/10 text-success hover:bg-success/20",
        confirmClass: "bg-success text-white hover:bg-success/90",
        placeholder: "e.g. Reviewed content and verified original attribution...",
    },
    {
        id: "warn",
        label: "⚠ Warn Author",
        title: "Issue Formal Warning to Author",
        description: "Logs a warning on the author profile and closes open reports.",
        buttonClass: "border border-warning/30 bg-warning/10 text-warning hover:bg-warning/20",
        confirmClass: "bg-warning text-black hover:bg-warning/90",
        placeholder: "e.g. Please edit out promotional links in section 2...",
    },
    {
        id: "remove",
        label: "✕ Remove Content",
        title: "Take Down Content",
        description: "Removes this content from public access immediately and logs the reason.",
        buttonClass: "border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
        confirmClass: "bg-destructive text-white hover:bg-destructive/90",
        placeholder: "e.g. Removed due to confirmed copyright/plagiarism violation...",
    },
    {
        id: "ban",
        label: "⊘ Ban Author & Remove",
        title: "Suspend Author Account & Remove Content",
        description: "Suspends the author from signing in or publishing, and removes this content.",
        buttonClass: "bg-destructive text-white hover:bg-destructive/90",
        confirmClass: "bg-destructive text-white hover:bg-destructive/90",
        placeholder: "e.g. Repeated severe harassment and spam violations...",
    },
]

/**
 * staff moderation decision panel for reported blogs and stories.
 *
 * @param {Object} props — component props
 * @param {"blog"|"story"} props.targetType — reported content category
 * @param {string} props.targetId — reported document identifier
 * @param {string|string[]} [props.userRoles] — current staff active roles
 * @param {string} [props.userRole] — current staff primary role fallback
 * @returns {JSX.Element} decision control bar
 */
export default function ReportDecisionPanel({
    targetType,
    targetId,
    userRoles,
    userRole,
}) {
    const activeRoles = userRoles || userRole
    const canDecide = hasPermission(activeRoles, PERMISSIONS.RESOLVE_REPORT)
    const [selectedDecision, setSelectedDecision] = useState(null)
    const [note, setNote] = useState("")
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    if (!canDecide) {
        return (
            <div className="rounded-xl border border-border bg-surface p-5 text-xs text-muted">
                You are viewing this report as an <strong className="text-foreground">Editor</strong>.
                Only Moderators or Administrators can execute final enforcement decisions (dismiss, warn, remove, or ban).
            </div>
        )
    }

    const activeOption = DECISION_OPTIONS.find((item) => item.id === selectedDecision)

    /**
     * validates resolution note on client with zod before applying moderation decision.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const parsed = resolveReportSchema.safeParse({
            targetType,
            targetId,
            decision: selectedDecision,
            note,
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await resolveReportAction(parsed.data)
            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <div className="rounded-xl border border-border bg-surface p-6 space-y-5">
            <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">
                    Final Moderation Decision
                </h2>
                <p className="text-xs text-muted">
                    Choose an action below. Decisions are logged and resolve all pending reports on this {targetType}.
                </p>
            </div>

            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* decision buttons */}
            <div className="flex flex-wrap items-center gap-3">
                {DECISION_OPTIONS.map((option) => (
                    <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                            setFieldErrors({})
                            setServerState(null)
                            setSelectedDecision(
                                selectedDecision === option.id ? null : option.id
                            )
                        }}
                        className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${option.buttonClass}`}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {/* confirmation note form */}
            {activeOption && (
                <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="rounded-lg border border-border bg-surface-hover/40 p-4 space-y-3"
                >
                    <div className="space-y-0.5">
                        <h3 className="text-xs font-bold text-foreground">
                            {activeOption.title}
                        </h3>
                        <p className="text-[11px] text-muted">
                            {activeOption.description}
                        </p>
                    </div>

                    <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={activeOption.placeholder}
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none resize-none"
                    />

                    {fieldErrors?.note && (
                        <p className="text-xs text-destructive">{fieldErrors.note[0]}</p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="submit"
                            disabled={isPending}
                            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${activeOption.confirmClass}`}
                        >
                            {isPending ? "Applying Decision..." : "Confirm Decision"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedDecision(null)}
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
