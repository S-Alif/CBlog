/**
 * submit report server action — lib/actions/report/submit-report-action.js
 *
 * logs a unique user report against a published blog or story.
 * automatically flags content for staff review once it crosses 5 unique reports.
 */

"use server"

import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Report from "@/lib/db/models/report"
import { submitReportSchema } from "@/lib/report/validation"
import { REPORT_ESCALATION_THRESHOLD } from "@/lib/constants/report"
import { PERMISSIONS } from "@/lib/constants/roles"
import { notifyReportEscalated } from "@/lib/notification/service"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * submits a unique report for a blog article or story.
 */
export const submitReportAction = createAction({
    requiredPermissions: [PERMISSIONS.CREATE_REPORT],
    schema: submitReportSchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "reports",
        `${data.targetType}-${data.targetId}`,
    ],
    errorMessage: "failed to submit report. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const { targetType, targetId, reason, evidence } = data
        const txOptions = dbSession ? { session: dbSession } : {}

        const TargetModel = targetType === "blog" ? Blog : Story
        const targetModelName = targetType === "blog" ? "Blog" : "Story"

        const targetDoc = await TargetModel.findById(targetId, null, txOptions)
        if (!targetDoc || targetDoc.status !== "published") {
            throw new Error("reported content could not be found")
        }

        if (targetDoc.author?.toString() === session.userId) {
            throw new Error("you cannot report your own content")
        }

        /* enforce one unique report per user per item */
        const existingReport = await Report.findOne(
            {
                targetType,
                targetId,
                reporter: session.userId,
            },
            null,
            txOptions
        )

        if (existingReport) {
            throw new Error("you have already reported this content")
        }

        const wasAlreadyFlagged = Boolean(targetDoc.isFlaggedForReview)

        const [createdReport] = await Report.create(
            [
                {
                    targetType,
                    targetModel: targetModelName,
                    targetId,
                    reporter: session.userId,
                    reason,
                    evidence,
                    status: targetDoc.isFlaggedForReview ? "flagged" : "pending",
                },
            ],
            txOptions
        )

        /* recount active open reports to determine escalation threshold */
        const openReportsCount = await Report.countDocuments(
            {
                targetType,
                targetId,
                status: { $in: ["pending", "flagged"] },
            },
            txOptions
        )

        const shouldEscalate = openReportsCount >= REPORT_ESCALATION_THRESHOLD

        if (shouldEscalate) {
            await Report.updateMany(
                {
                    targetType,
                    targetId,
                    status: "pending",
                },
                {
                    $set: { status: "flagged" },
                },
                txOptions
            )
        }

        await TargetModel.findByIdAndUpdate(
            targetId,
            {
                $set: {
                    reportCount: openReportsCount,
                    isFlaggedForReview: shouldEscalate,
                },
            },
            txOptions
        )

        if (!wasAlreadyFlagged && shouldEscalate) {
            await notifyReportEscalated({
                targetType,
                targetId,
                targetTitle: targetDoc.title,
                targetAuthorId: targetDoc.author?.toString(),
                reportCount: openReportsCount,
                actorId: session.userId,
                escalationKey: createdReport._id.toString(),
                dbSession,
            })
        }

        return actionSuccess(
            "report submitted. thank you for helping keep the community safe.",
            {
                reportCount: openReportsCount,
                flagged: shouldEscalate,
            }
        )
    },
})
