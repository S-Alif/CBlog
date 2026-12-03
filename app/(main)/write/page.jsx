/**
 * write article page — app/(main)/write/page.jsx
 *
 * new blog post authoring screen.
 * restricted to writers and administrators.
 */

import Link from "next/link"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import BlogForm from "@/components/blog/blog-form"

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
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
            {/* write page header bar */}
            <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Create Article
                    </h1>
                    <p className="text-xs text-muted">
                        Publish your ideas freely to the StoryBlogs community.
                    </p>
                </div>

                {/* link to personal blog dashboard */}
                <Link
                    href="/write/my-blogs"
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    View My Articles →
                </Link>
            </div>

            {/* article authoring form */}
            <BlogForm isAdmin={isAdmin} />
        </div>
    )
}
