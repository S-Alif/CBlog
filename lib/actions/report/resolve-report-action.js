/**
 * resolve report server action — lib/actions/report/resolve-report-action.js
 *
 * executes moderator/admin decisions on reported content:
 * dismiss, warn author, remove content, or ban author.
 */

"use server"

import mongoose from "mongoose"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import User from "@/lib/db/models/user"
import Report from "@/lib/db/models/report"
import { resolveReportSchema } from "@/lib/report/validation"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { notifyReportResolved } from "@/lib/notification/service"
import { createAction } from "@/lib/actions/create-action"

/**
 * applies a moderation decision (dismiss, warn, remove, ban) to reported content.
 */
export const resolveReportAction = createAction({
    requiredPermissions: [PERMISSIONS.RESOLVE_REPORT],
    schema: resolveReportSchema,
    useTransaction: true,
    revalidationTags: ({ data }) => [
        "reports",
        "blogs",
        "stories",
        `${data.targetType}-${data.targetId}`,
    ],
    errorMessage: "failed to resolve report. please try again.",
    handler: async ({ data, session, dbSession }) => {
        const { targetType, targetId, decision, note } = data
        const eventId = new mongoose.Types.ObjectId().toString()
        const txOptions = dbSession ? { session: dbSession } : {}

        const TargetModel = targetType === "blog" ? Blog : Story
        const targetDoc = await TargetModel.findById(targetId, null, txOptions)

        if (!targetDoc) {
            throw new Error("reported content not found")
        }

        const wasFlagged = Boolean(targetDoc.isFlaggedForReview)

        /* prevent writers holding temporary moderator roles from resolving reports on own content */
        const isSelf = targetDoc.author?.toString() === session.userId
        const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
        if (isSelf && !isAdmin) {
            throw new Error("you cannot resolve reports on your own content")
        }

        if (decision === "dismiss") {
            /* clear report flag and close open reports without punishing author */
            await Report.updateMany(
                {
                    targetType,
                    targetId,
                    status: { $in: ["pending", "flagged"] },
                },
                {
                    $set: {
                        status: "dismissed",
                        resolutionNote: note,
                        resolvedBy: session.userId,
                        resolvedAt: new Date(),
                    },
                },
                txOptions
            )

            targetDoc.isFlaggedForReview = false
            targetDoc.reportCount = 0
            await targetDoc.save(txOptions)
        } else {
            /* apply enforcement action to author and/or content */
            if (decision === "warn") {
                await User.findByIdAndUpdate(
                    targetDoc.author,
                    {
                        $inc: { warningsCount: 1 },
                        $push: {
                            warningNotes: {
                                reason: note,
                                issuedBy: session.userId,
                                createdAt: new Date(),
                            },
                        },
                    },
                    txOptions
                )
            }

            if (decision === "remove" || decision === "ban") {
                targetDoc.status = "removed"
                targetDoc.removalReason = note
            }

            if (decision === "ban") {
                await User.findByIdAndUpdate(
                    targetDoc.author,
                    {
                        $set: {
                            isBanned: true,
                            banReason: note,
                            bannedAt: new Date(),
                        },
                    },
                    txOptions
                )
            }

            targetDoc.isFlaggedForReview = false
            await targetDoc.save(txOptions)

            await Report.updateMany(
                {
                    targetType,
                    targetId,
                    status: { $in: ["pending", "flagged"] },
                },
                {
                    $set: {
                        status: "actioned",
                        resolutionNote: note,
                        resolvedBy: session.userId,
                        resolvedAt: new Date(),
                    },
                },
                txOptions
            )
        }

        await notifyReportResolved({
            targetType,
            targetId,
            targetSlug: targetDoc.slug,
            targetTitle: targetDoc.title,
            targetAuthorId: targetDoc.author?.toString(),
            decision,
            note,
            wasFlagged,
            actorId: session.userId,
            eventId,
            dbSession,
        })

        return {
            redirectTo: ROUTES.ADMIN_REPORTS,
        }
    },
})
