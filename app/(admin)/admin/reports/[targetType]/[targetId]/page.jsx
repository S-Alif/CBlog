/**
 * report inspection screen — app/(admin)/admin/reports/[targetType]/[targetId]/page.jsx
 *
 * displays all user reports for a blog or story and renders the content for staff review.
 * enforces story ip privacy: stories remain encrypted until crossing 5+ unique reports.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Report from "@/lib/db/models/report"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import User from "@/lib/db/models/user"
import { PERMISSIONS, requirePermission } from "@/lib/auth/permissions"
import { decryptStoryContent } from "@/lib/crypto/encryption"
import { REPORT_ESCALATION_THRESHOLD } from "@/lib/constants/report"
import ReportDecisionPanel from "@/components/report/report-decision-panel"

export const instant = false

export const metadata = {
    title: "Review Reported Content",
    description: "inspect community reports and decide enforcement actions.",
}

/**
 * staff report inspection and resolution page.
 *
 * @param {Object} props — route props
 * @param {Promise<{ targetType: string, targetId: string }>} props.params — async route params
 * @returns {Promise<JSX.Element>} inspection view
 */
export default async function ReportInspectionPage({ params }) {
    const session = await requirePermission(PERMISSIONS.REVIEW_REPORTED_CONTENT)
    const { targetType, targetId } = await params

    if (!["blog", "story"].includes(targetType) || !/^[a-f\d]{24}$/i.test(targetId)) {
        notFound()
    }

    await connectToDatabase()

    const TargetModel = targetType === "blog" ? Blog : Story
    const targetDoc = await TargetModel.findById(targetId)
        .populate("author", "name username email avatar warningsCount isBanned banReason")
        .lean()

    if (!targetDoc) {
        notFound()
    }

    const reports = await Report.find({
        targetType,
        targetId,
    })
        .populate("reporter", "name username email")
        .sort({ createdAt: -1 })
        .lean()

    const openReportsCount = reports.filter((r) =>
        ["pending", "flagged"].includes(r.status)
    ).length

    /* story content only unlocks for staff review after crossing escalation threshold */
    const canInspectStoryManuscript =
        targetType === "story" &&
        (Boolean(targetDoc.isFlaggedForReview) ||
            openReportsCount >= REPORT_ESCALATION_THRESHOLD ||
            targetDoc.status === "removed")

    let decryptedChapters = []
    if (canInspectStoryManuscript) {
        const chapters = await Chapter.find({
            story: targetId,
            status: "published",
        })
            .sort({ chapterNumber: 1 })
            .lean()

        decryptedChapters = chapters.map((chapter) => ({
            _id: chapter._id.toString(),
            chapterNumber: chapter.chapterNumber,
            title: chapter.title,
            htmlContent: decryptStoryContent(
                chapter.content,
                chapter.iv,
                chapter.authTag
            ),
        }))
    }

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* top navigation bar */}
            <div className="flex items-center justify-between border-b border-border pb-4">
                <Link
                    href="/admin/reports"
                    className="text-xs font-medium text-muted hover:text-foreground transition-colors"
                >
                    ← Back to Reported Queue
                </Link>

                <span className="text-xs text-muted uppercase tracking-wider font-semibold">
                    {targetType} Report Review
                </span>
            </div>

            {/* target summary and author discipline status */}
            <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border border-border bg-surface-hover uppercase">
                        {targetType}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border bg-surface-hover uppercase">
                        Content status: {targetDoc.status}
                    </span>
                    <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border uppercase ${
                            openReportsCount >= REPORT_ESCALATION_THRESHOLD
                                ? "bg-destructive/10 text-destructive border-destructive/20"
                                : "bg-warning/10 text-warning border-warning/20"
                        }`}
                    >
                        {openReportsCount} open reports
                    </span>
                </div>

                <h1 className="text-2xl font-bold text-foreground">
                    {targetDoc.title}
                </h1>

                <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <span>
                        Author: <strong className="text-foreground">{targetDoc.author?.name || "Unknown"}</strong>
                    </span>
                    <span>•</span>
                    <span>Prior warnings: {targetDoc.author?.warningsCount || 0}</span>
                    {targetDoc.author?.isBanned && (
                        <>
                            <span>•</span>
                            <span className="text-destructive font-semibold">Account Banned</span>
                        </>
                    )}
                </div>
            </div>

            {/* final moderation controls */}
            <ReportDecisionPanel
                targetType={targetType}
                targetId={targetId}
                userRoles={session.roles}
            />

            {/* submitted user reports list */}
            <div className="space-y-3">
                <h2 className="text-base font-semibold text-foreground">
                    Submitted Reports ({reports.length})
                </h2>

                {reports.length === 0 ? (
                    <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">
                        No reports logged for this item.
                    </div>
                ) : (
                    <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
                        {reports.map((report) => (
                            <div
                                key={report._id.toString()}
                                className="p-4 space-y-2"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-destructive/20 bg-destructive/10 text-destructive uppercase">
                                            {report.reason}
                                        </span>
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-border bg-surface-hover text-muted uppercase">
                                            {report.status}
                                        </span>
                                    </div>
                                    <span className="text-muted">
                                        Reported by {report.reporter?.name || "User"} •{" "}
                                        {new Date(report.createdAt).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            year: "numeric",
                                        })}
                                    </span>
                                </div>

                                <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                                    {report.evidence}
                                </p>

                                {report.resolutionNote && (
                                    <p className="text-[11px] text-muted border-t border-border pt-2">
                                        Staff resolution: {report.resolutionNote}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* content inspection area */}
            <div className="space-y-4">
                <h2 className="text-base font-semibold text-foreground">
                    Content Under Review
                </h2>

                {targetType === "blog" ? (
                    <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
                        <div
                            className="prose prose-neutral dark:prose-invert max-w-none text-sm leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: targetDoc.content }}
                        />
                    </div>
                ) : !canInspectStoryManuscript ? (
                    /* ip privacy shield for stories below report threshold */
                    <div className="rounded-xl border border-border bg-surface p-8 text-center space-y-2">
                        <p className="text-sm font-semibold text-foreground">
                            Story Manuscript Protected (Below {REPORT_ESCALATION_THRESHOLD}-Report Threshold)
                        </p>
                        <p className="text-xs text-muted max-w-lg mx-auto leading-relaxed">
                            To protect author intellectual property, chapters stay encrypted and inaccessible to staff until at least {REPORT_ESCALATION_THRESHOLD} unique reports trigger automatic escalation.
                        </p>
                        <div className="pt-4 text-left max-w-xl mx-auto border-t border-border mt-4">
                            <p className="text-[11px] font-semibold uppercase text-muted mb-1">
                                Public Synopsis
                            </p>
                            <p className="text-xs text-foreground leading-relaxed">
                                {targetDoc.synopsis}
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="rounded-xl border border-border bg-surface p-6 space-y-2">
                            <span className="text-[11px] font-semibold uppercase text-muted">
                                Synopsis
                            </span>
                            <p className="text-xs text-foreground leading-relaxed">
                                {targetDoc.synopsis}
                            </p>
                        </div>

                        {decryptedChapters.map((chapter) => (
                            <div
                                key={chapter._id}
                                className="rounded-xl border border-border bg-surface p-6 space-y-3"
                            >
                                <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                                    Chapter {chapter.chapterNumber}: {chapter.title}
                                </h3>
                                <div
                                    className="prose prose-neutral dark:prose-invert max-w-none text-sm leading-relaxed"
                                    dangerouslySetInnerHTML={{ __html: chapter.htmlContent }}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
