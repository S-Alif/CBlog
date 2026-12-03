/**
 * new story page — app/(main)/write/stories/page.jsx
 *
 * screen for creating a new serialized story or fiction novel.
 * restricted to writers and administrators.
 */

import Link from "next/link"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole, hasPermission } from "@/lib/constants/roles"
import StoryForm from "@/components/story/story-form"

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
        <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
            {/* header bar */}
            <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Create New Story
                    </h1>
                    <p className="text-xs text-muted">
                        Set up your book details. You will be able to add chapters right after saving.
                    </p>
                </div>

                <Link
                    href="/write/my-stories"
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    ← My Stories
                </Link>
            </div>

            {/* story details form */}
            <StoryForm
                isAdmin={isAdmin}
                canCurate={canCurate}
            />
        </div>
    )
}
