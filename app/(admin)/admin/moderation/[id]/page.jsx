/**
 * article review screen — app/(admin)/admin/moderation/[id]/page.jsx
 *
 * full page review environment for staff members to inspect an article,
 * verify author credentials, and take moderation actions.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import User from "@/lib/db/models/user"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLE_LABELS, ROLES } from "@/lib/constants/roles"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import ModerationPanel from "@/components/moderation/moderation-panel"

export const instant = false

export const metadata = {
    title: "Review Article",
    description: "editorial review and moderation panel for submitted blog articles.",
}

/**
 * single article review view component.
 *
 * @param {Object} props — page props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} review screen
 */
export default async function ReviewArticlePage({ params }) {
    const session = await requirePermission(PERMISSIONS.SUGGEST_BLOG_EDIT)
    const { id } = await params

    await connectToDatabase()
    const blog = await Blog.findById(id).populate("author", "name username email avatar roles temporaryRoles createdAt")

    if (!blog) {
        notFound()
    }

    const authorRoleInfo = blog.author
        ? serializeUserRoles(blog.author)
        : {
            primaryRole: ROLES.READER,
            roles: [ROLES.READER],
        }
    const authorRoleLabel = ROLE_LABELS[authorRoleInfo.primaryRole] || authorRoleInfo.primaryRole

    const formattedJoinDate = blog.author?.createdAt
        ? new Date(blog.author.createdAt).toLocaleDateString("en-US", {
            month: "short",
            year: "numeric",
        })
        : "Unknown"

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            {/* navigation back link */}
            <div className="flex items-center justify-between">
                <Link
                    href="/admin/moderation"
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    ← Back to Moderation Queue
                </Link>

                <span className="text-xs text-muted">
                    ID: {blog._id.toString()}
                </span>
            </div>

            {/* active moderation actions panel */}
            <ModerationPanel
                blogId={blog._id.toString()}
                currentStatus={blog.status}
                userRoles={session.roles}
            />

            {/* existing revision note alert if present */}
            {blog.revisionNote && (
                <div className="rounded-xl border border-warning/20 bg-warning/5 p-5 space-y-1">
                    <p className="text-xs font-semibold text-warning uppercase tracking-wider">
                        Current Editorial Feedback
                    </p>
                    <p className="text-xs text-foreground-secondary leading-relaxed">
                        {blog.revisionNote}
                    </p>
                </div>
            )}

            {/* author inspection card */}
            <div className="rounded-xl border border-border bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full border border-border bg-surface-hover overflow-hidden flex items-center justify-center shrink-0">
                        {blog.author?.avatar ? (
                            <img
                                src={blog.author.avatar}
                                alt={blog.author.name}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <span className="text-base font-bold text-muted">
                                {blog.author?.name?.[0]?.toUpperCase() || "A"}
                            </span>
                        )}
                    </div>

                    <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">
                                {blog.author?.name}
                            </p>
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium border bg-surface-hover text-muted uppercase">
                                {authorRoleLabel}
                            </span>
                        </div>
                        <p className="text-xs text-muted">
                            {blog.author?.email} • Member since {formattedJoinDate}
                        </p>
                    </div>
                </div>

                <Link
                    href={`/profile/${blog.author?._id?.toString()}`}
                    target="_blank"
                    className="text-xs text-accent hover:text-accent-hover"
                >
                    View Public Profile ↗
                </Link>
            </div>

            {/* seo & opengraph inspection section */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                    Author SEO Configuration
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                        <span className="text-muted block">
                            Search Title:
                        </span>
                        <span className="text-foreground font-medium">
                            {blog.seo?.metaTitle || "Default (using article title)"}
                        </span>
                    </div>

                    <div>
                        <span className="text-muted block">
                            Share Image URL:
                        </span>
                        <span className="text-foreground font-medium break-all">
                            {blog.seo?.shareImage || "None specified"}
                        </span>
                    </div>
                </div>

                {blog.seo?.metaDescription && (
                    <div className="text-xs pt-1 border-t border-border">
                        <span className="text-muted block">
                            Meta Description:
                        </span>
                        <span className="text-foreground">
                            {blog.seo.metaDescription}
                        </span>
                    </div>
                )}
            </div>

            {/* article content preview container */}
            <article className="rounded-xl border border-border bg-surface p-6 sm:p-10 space-y-8">
                {/* article meta header */}
                <div className="space-y-3 border-b border-border pb-6">
                    <div className="flex flex-wrap items-center gap-2">
                        {blog.tags?.map((tag) => (
                            <span
                                key={tag}
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-surface-hover text-foreground-secondary border border-border"
                            >
                                #{tag}
                            </span>
                        ))}
                        <span className="text-xs text-muted">
                            • {blog.readTimeMinutes} min read
                        </span>
                    </div>

                    <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                        {blog.title}
                    </h1>

                    {blog.excerpt && (
                        <p className="text-sm text-muted leading-relaxed">
                            {blog.excerpt}
                        </p>
                    )}
                </div>

                {/* rendered article html body */}
                <div
                    className="prose prose-neutral dark:prose-invert max-w-none text-foreground leading-relaxed space-y-4"
                    dangerouslySetInnerHTML={{ __html: blog.content }}
                />
            </article>
        </div>
    )
}
