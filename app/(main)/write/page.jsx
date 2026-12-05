/**
 * write article page — app/(main)/write/page.jsx
 *
 * new blog post authoring screen.
 * restricted to writers and administrators.
 */

import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import BlogForm from "@/components/blog/blog-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Write a New Article",
    description: "compose and submit your blog post on storyblogs.",
}

/**
 * article composition screen component.
 *
 * @returns {Promise<JSX.Element>} write page
 */
export default async function WriteBlogPage() {
    const session = await requirePermission(PERMISSIONS.WRITE_BLOG)
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* write page header bar */}
            <StudioPageHeader
                eyebrow="Editorial Composer"
                title="Create Article"
                description="Publish your essays freely to the StoryBlogs community."
                secondaryAction={{
                    href: ROUTES.MY_BLOGS,
                    label: "My Articles",
                }}
                primaryAction={{
                    href: ROUTES.WRITER_DASHBOARD,
                    label: "Dashboard",
                }}
            />

            {/* article authoring form */}
            <BlogForm isAdmin={isAdmin} />
            </div>
        </EditorialPageView>
    )
}
