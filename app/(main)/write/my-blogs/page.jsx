/**
 * author articles dashboard — app/(main)/write/my-blogs/page.jsx
 *
 * displays all articles created by the authenticated writer.
 * shows status badges, revision notes, view counts, and management actions.
 */

import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS } from "@/lib/constants/roles"
import { deleteBlogAction } from "@/lib/actions/blog/delete-blog-action"

export const instant = false

export const metadata = {
    title: "My Articles",
    description: "manage and track all your drafted and published blogs.",
}

/**
 * writer blog management screen.
 *
 * @returns {Promise<JSX.Element>} author articles list
 */
export default async function MyBlogsPage() {
    const session = await requirePermission(PERMISSIONS.WRITE_BLOG)

    await connectToDatabase()
    const blogs = await Blog.find({ author: session.userId }).sort({ updatedAt: -1 })

    /* status badge style lookup */
    const statusStyles = {
        draft: "bg-surface border-border text-muted",
        pending: "bg-warning/10 text-warning border-warning/20",
        approved: "bg-accent/10 text-accent border-accent/20",
        published: "bg-success/10 text-success border-success/20",
        needs_revision: "bg-destructive/10 text-destructive border-destructive/20",
        rejected: "bg-destructive/10 text-destructive border-destructive/20",
    }

    return (
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
            {/* dashboard header bar */}
            <div className="flex items-end justify-between border-t-2 border-foreground/85 pt-4 pb-2">
                <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                        Creator Archive
                    </span>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
                        My Articles
                    </h1>
                    <p className="text-xs text-muted">
                        Manage your published blogs, drafts, and submissions under review.
                    </p>
                </div>

                <Link
                    href="/write"
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                >
                    + Write New Article
                </Link>
            </div>

            {/* articles list container */}
            {blogs.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-3">
                    <p className="text-sm font-medium text-foreground">
                        You have not written any articles yet
                    </p>
                    <p className="text-xs text-muted max-w-sm mx-auto">
                        Share your thoughts, tutorials, and insights with readers worldwide.
                    </p>
                    <Link
                        href="/write"
                        className="inline-block mt-2 text-xs font-medium text-accent hover:text-accent-hover"
                    >
                        Write your first article →
                    </Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {blogs.map((blog) => {
                        const badgeClass = statusStyles[blog.status] || statusStyles.draft

                        return (
                            <div
                                key={blog._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 space-y-3 hover:border-border-hover transition-colors"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    {/* blog title and status tag */}
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-lg font-semibold text-foreground">
                                                {blog.title}
                                            </h2>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border uppercase tracking-wider ${badgeClass}`}>
                                                {blog.status.replace("_", " ")}
                                            </span>
                                        </div>

                                        <p className="text-xs text-muted">
                                            Last updated {new Date(blog.updatedAt).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })} • {blog.readTimeMinutes} min read • {blog.viewsCount} views
                                        </p>
                                    </div>

                                    {/* action links */}
                                    <div className="flex items-center gap-3 pt-2 sm:pt-0">
                                        {blog.status === "published" && (
                                            <Link
                                                href={`/blog/${blog.slug}`}
                                                className="text-xs text-accent hover:text-accent-hover"
                                            >
                                                View
                                            </Link>
                                        )}

                                        <Link
                                            href={`/write/${blog._id.toString()}`}
                                            className="text-xs text-foreground-secondary hover:text-foreground"
                                        >
                                            Edit
                                        </Link>

                                        <form action={deleteBlogAction}>
                                            <input
                                                type="hidden"
                                                name="blogId"
                                                value={blog._id.toString()}
                                            />
                                            <button
                                                type="submit"
                                                className="text-xs text-destructive hover:text-destructive-hover"
                                            >
                                                Delete
                                            </button>
                                        </form>
                                    </div>
                                </div>

                                {/* revision feedback alert from editorial team */}
                                {blog.status === "needs_revision" && blog.revisionNote && (
                                    <div className="rounded-lg bg-warning/10 border border-warning/20 p-3 text-xs text-warning space-y-1">
                                        <p className="font-semibold">
                                            Editor Note:
                                        </p>
                                        <p>{blog.revisionNote}</p>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
