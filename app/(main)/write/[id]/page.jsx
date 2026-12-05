/**
 * edit article page — app/(main)/write/[id]/page.jsx
 *
 * allows authors to update their existing blog drafts or published articles.
 * updating a published post resubmits it for moderation.
 */

import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import BlogForm from "@/components/blog/blog-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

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
        <EditorialPageView transitionKey={blog._id.toString()}>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* edit page header bar */}
            <StudioPageHeader
                eyebrow="Editorial Composer"
                title="Edit Article"
                description="Changes to published articles will be submitted for editorial approval."
                secondaryAction={{
                    href: ROUTES.MY_BLOGS,
                    label: "← My Articles",
                }}
            />

            {/* article editing form */}
            <BlogForm
                blog={plainBlogData}
                isAdmin={isAdmin}
            />
            </div>
        </EditorialPageView>
    )
}
