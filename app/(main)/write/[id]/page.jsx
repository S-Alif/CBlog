/**
 * edit article page — app/(main)/write/[id]/page.jsx
 *
 * allows authors to update their existing blog drafts or published articles.
 * updating a published post resubmits it for moderation.
 */

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import BlogForm from "@/components/blog/blog-form"

export const instant = false

export const metadata = {
    title: "Edit Article",
    description: "edit and update your article on storyblogs.",
}

/**
 * article editing screen component.
 *
 * @param {Object} props — route props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} edit article screen
 */
export default async function EditBlogPage({ params }) {
    const session = await requirePermission(PERMISSIONS.WRITE_BLOG)
    const { id } = await params

    await connectToDatabase()
    const blog = await Blog.findById(id)

    if (!blog) {
        notFound()
    }

    const isAuthor = blog.author.toString() === session.userId
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

    if (!isAuthor && !isAdmin) {
        redirect("/unauthorized")
    }

    /* serialize mongoose document for client form */
    const plainBlogData = {
        _id: blog._id.toString(),
        title: blog.title,
        content: blog.content,
        excerpt: blog.excerpt,
        tags: blog.tags,
        status: blog.status,
        seo: {
            metaTitle: blog.seo?.metaTitle || "",
            metaDescription: blog.seo?.metaDescription || "",
            shareImage: blog.seo?.shareImage || "",
        },
    }

    return (
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
            {/* edit page header bar */}
            <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Edit Article
                    </h1>
                    <p className="text-xs text-muted">
                        Changes to published articles will be submitted for editorial approval.
                    </p>
                </div>

                <Link
                    href="/write/my-blogs"
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    ← Back to My Articles
                </Link>
            </div>

            {/* article editing form */}
            <BlogForm
                blog={plainBlogData}
                isAdmin={isAdmin}
            />
        </div>
    )
}
