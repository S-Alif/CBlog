/**
 * content report button & form — components/report/report-button.jsx
 *
 * allows authenticated readers and writers to report published blogs or stories.
 * validates reason and evidence on client with zod before calling submitReportAction.
 */

"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { REPORT_REASONS, submitReportSchema } from "@/lib/report/validation"
import { submitReportAction } from "@/lib/actions/report/submit-report-action"

/**
 * interactive report trigger and collapsible report submission drawer.
 *
 * @param {Object} props — component props
 * @param {"blog"|"story"} props.targetType — reported content type
 * @param {string} props.targetId — reported blog or story id
 * @param {string} props.redirectSlugPath — current page path for login redirect
 * @param {boolean} props.isLoggedIn — whether visitor has an active session
 * @param {boolean} props.isAuthor — whether current user authored the content
 * @param {boolean} [props.alreadyReported=false] — whether current user already reported this item
 * @returns {JSX.Element|null} report control widget
 */
export default function ReportButton({
    targetType,
    targetId,
    redirectSlugPath,
    isLoggedIn,
    isAuthor,
    alreadyReported = false,
}) {
    const [isOpen, setIsOpen] = useState(false)
    const [isPending, startTransition] = useTransition()
    const [reason, setReason] = useState(REPORT_REASONS[0].value)
    const [evidence, setEvidence] = useState("")
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)
    const [hasSubmitted, setHasSubmitted] = useState(alreadyReported)

    if (isAuthor) {
        return null
    }

    if (!isLoggedIn) {
        return (
            <Link
                href={`/login?next=${redirectSlugPath}`}
                className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-destructive transition-colors"
            >
                ⚑ Report {targetType}
            </Link>
        )
    }

    /**
     * validates report fields on client with zod and sends report to server action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const parsed = submitReportSchema.safeParse({
            targetType,
            targetId,
            reason,
            evidence,
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = await submitReportAction(parsed.data)
            setServerState(response)
            if (response?.success) {
                setHasSubmitted(true)
                setEvidence("")
            } else if (response?.data && typeof response.data === "object") {
                setFieldErrors(response.data)
            }
        })
    }

    return (
        <div className="space-y-3">
            {/* toggle button */}
            {!isOpen && !hasSubmitted && (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-destructive transition-colors"
                >
                    ⚑ Report {targetType}
                </button>
            )}

            {hasSubmitted && !isOpen && (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                    ✓ You have reported this {targetType}
                </span>
            )}

            {/* inline report submission panel */}
            {isOpen && (
                <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-semibold text-foreground">
                                Report this {targetType}
                            </h3>
                            <p className="text-xs text-muted">
                                Reports are confidential. Content with 5+ unique reports is automatically escalated to moderators.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="text-xs text-muted hover:text-foreground"
                        >
                            Close ✕
                        </button>
                    </div>

                    {serverState?.message && (
                        <div
                            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                                serverState.success
                                    ? "bg-success/10 border-success/20 text-success"
                                    : "bg-destructive/10 border-destructive/20 text-destructive"
                            }`}
                        >
                            {serverState.message}
                        </div>
                    )}

                    {!hasSubmitted && (
                        <form
                            onSubmit={handleSubmit}
                            noValidate
                            className="space-y-4"
                        >
                            {/* report category selector */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={`report-reason-${targetId}`}
                                    className="block text-xs font-medium text-foreground"
                                >
                                    Reason
                                </label>
                                <select
                                    id={`report-reason-${targetId}`}
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                                >
                                    {REPORT_REASONS.map((item) => (
                                        <option
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </option>
                                    ))}
                                </select>
                                {fieldErrors?.reason && (
                                    <p className="text-xs text-destructive">{fieldErrors.reason[0]}</p>
                                )}
                            </div>

                            {/* supporting details textarea */}
                            <div className="space-y-1">
                                <label
                                    htmlFor={`report-evidence-${targetId}`}
                                    className="block text-xs font-medium text-foreground"
                                >
                                    Details & Evidence
                                </label>
                                <textarea
                                    id={`report-evidence-${targetId}`}
                                    rows={3}
                                    value={evidence}
                                    onChange={(e) => setEvidence(e.target.value)}
                                    placeholder="Describe what violates community guidelines (e.g. copied text, harassment, copyright details)..."
                                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none resize-none"
                                />
                                {fieldErrors?.evidence && (
                                    <p className="text-xs text-destructive">{fieldErrors.evidence[0]}</p>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="submit"
                                    disabled={isPending}
                                    className="rounded-lg bg-destructive px-4 py-2 text-xs font-semibold text-white hover:bg-destructive/90 transition-colors disabled:opacity-50"
                                >
                                    {isPending ? "Submitting..." : "Submit Report"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </div>
    )
}
