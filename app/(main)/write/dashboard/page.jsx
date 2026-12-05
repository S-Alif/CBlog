/**
 * writer analytics and content dashboard — app/(main)/write/dashboard/page.jsx
 *
 * central creator overview surfacing readership views, serialized story sales,
 * 70/30 royalty calculations, monthly pass slot redemptions, and article review status.
 */

import { Suspense } from "react"
import { connection } from "next/server"
import { requirePermission } from "@/lib/auth/permissions"
import {
    PERMISSIONS,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getWriterDashboardAnalytics } from "@/lib/writer/analytics"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"
import {
    BlogPipelineSection,
    EditorialAttentionBanner,
    MonthlyRevenueSection,
    OverviewKpiGrid,
    RecentSalesLedgerSection,
    StoryPerformanceSection,
    WriterDashboardSkeleton,
} from "@/components/writer/dashboard-sections"

export const instant = false

export const metadata = {
    title: "Writer Dashboard",
    description: "manage your articles, serialized stories, readership analytics, and 70% creator royalties.",
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * streams authenticated creator analytics and content management tables.
 *
 * @returns {Promise<JSX.Element>} rendered dashboard body
 */
async function WriterDashboardContent() {
    await connection()

    const session = await requirePermission(PERMISSIONS.VIEW_OWN_ANALYTICS)
    const canViewEarnings = hasPermission(session.roles, PERMISSIONS.VIEW_OWN_EARNINGS)
    const analytics = await getWriterDashboardAnalytics(session.userId)
    const flaggedStories = analytics.stories.rows.filter(
        (story) => story.isFlaggedForReview
    )

    return (
        <div className="space-y-10">
            {/* top metric ribbon */}
            <OverviewKpiGrid
                overview={analytics.overview}
                storySummary={analytics.stories.summary}
                blogSummary={analytics.blogs}
                canViewEarnings={canViewEarnings}
            />

            {/* revision or flagged moderation attention items */}
            <EditorialAttentionBanner
                needsAttentionBlogs={analytics.blogs.needsAttention}
                flaggedStories={flaggedStories}
            />

            {/* serialized story performance & direct sales vs slot unlocks */}
            <StoryPerformanceSection
                stories={analytics.stories.rows}
                summary={analytics.stories.summary}
                canViewEarnings={canViewEarnings}
            />

            {/* monthly revenue split & blog moderation pipeline */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {canViewEarnings && (
                    <div className="lg:col-span-5">
                        <MonthlyRevenueSection monthlyRevenue={analytics.stories.monthlyRevenue} />
                    </div>
                )}

                <div className={canViewEarnings ? "lg:col-span-7" : "lg:col-span-12"}>
                    <BlogPipelineSection blogs={analytics.blogs} />
                </div>
            </div>

            {/* chronological reader purchase feed */}
            {canViewEarnings && (
                <RecentSalesLedgerSection transactions={analytics.stories.recentTransactions} />
            )}
        </div>
    )
}

/**
 * writer dashboard shell page with static masthead and streamed data sections.
 *
 * @returns {JSX.Element} writer studio dashboard page
 */
export default function WriterDashboardPage() {
    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* studio masthead & quick authoring actions */}
            <StudioPageHeader
                eyebrow="Creator Analytics & Royalties"
                title="Writer Dashboard"
                description="Track readership views, article moderation feedback, serialized story unlocks, and net 70% creator royalties after discounts."
                secondaryAction={{
                    href: ROUTES.WRITE_BLOG,
                    label: "+ New Article",
                }}
                primaryAction={{
                    href: ROUTES.WRITE_STORY,
                    label: "+ New Story",
                }}
            />

            {/* dynamic writer metrics loaded behind suspense boundary */}
            <Suspense fallback={<WriterDashboardSkeleton />}>
                <WriterDashboardContent />
            </Suspense>
            </div>
        </EditorialPageView>
    )
}
