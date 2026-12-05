/**
 * new story page — app/(main)/write/stories/page.jsx
 *
 * screen for creating a new serialized story or fiction novel.
 * restricted to writers and administrators.
 */

import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole, hasPermission } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import StoryForm from "@/components/story/story-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Create New Story",
    description: "start a new serialized fiction story on storyblogs.",
}

/**
 * create story screen component.
 *
 * @returns {Promise<JSX.Element>} new story page
 */
export default async function NewStoryPage() {
    const session = await requirePermission(PERMISSIONS.WRITE_STORY)
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])
    const canCurate = hasPermission(session.roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)

    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* header bar */}
            <StudioPageHeader
                eyebrow="Fiction Builder"
                eyebrowTone="brass"
                title="Create New Story"
                description="Set up your book jacket details. You can add encrypted chapters right after saving."
                secondaryAction={{
                    href: ROUTES.MY_STORIES,
                    label: "← My Stories",
                }}
            />

            {/* story details form */}
            <StoryForm
                isAdmin={isAdmin}
                canCurate={canCurate}
            />
            </div>
        </EditorialPageView>
    )
}
