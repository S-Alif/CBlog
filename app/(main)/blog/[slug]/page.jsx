/**
 * public blog reader page — app/(main)/blog/[slug]/page.jsx
 *
 * pure server component providing ssr-rendered blog article delivery.
 * zero client javascript touches article content, protecting raw text from client scraping.
 * supports author-customized seo and social open graph metadata.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import Report from "@/lib/db/models/report"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { isStaffRoles } from "@/lib/constants/roles"
import { BLOG_STATUS } from "@/lib/constants/content"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"
import ReportButton from "@/components/report/report-button"

export const instant = false

/**
 * generates dynamic seo and opengraph metadata for the article.
 *
 * @param {Object} props — route props
 * @param {Promise<{ slug: string }>} props.params — async route parameters
 * @returns {Promise<Object>} complete metadata object
 */
export async function generateMetadata({ params }) {
    const { slug } = await params

    try {
        await connectToDatabase()
        const [blog, fallbackOgImage] = await Promise.all([
            Blog.findOne({ slug }).populate("author", "name"),
            getGlobalFallbackOgImage(),
        ])

        if (!blog) {
            return {
                title: "Article Not Found",
                robots: {
                    index: false,
                    follow: false,
                },
            }
        }

        const pageTitle = blog.seo?.metaTitle || blog.title
        const pageDescription = blog.seo?.metaDescription || blog.excerpt || blog.title

        return buildContentSeoMetadata({
            isPublished: blog.status === BLOG_STATUS.PUBLISHED,
            fallbackTitle: "Article Preview",
            title: pageTitle,
            description: pageDescription,
            canonicalPath: `/blog/${blog.slug}`,
            shareImage: blog.seo?.shareImage || "",
            fallbackOgImage,
            ogType: "article",
            publishedTime: blog.publishedAt?.toISOString(),
            authorName: blog.author?.name || "StoryBlogs Author",
        })
    } catch {
        return {
            title: "StoryBlogs Article",
        }
    }
}

/**
 * server component displaying article content.
 *
 * @param {Object} props — component props
 * @param {Promise<{ slug: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} ssr article page
 */
export default async function BlogReaderPage({ params }) {
    const { slug } = await params

    await connectToDatabase()
    const blog = await Blog.findOne({ slug }).populate("author", "name username bio avatar")

    if (!blog) {
        notFound()
    }

    const session = await getSession()
    const isAuthor = session?.userId === blog.author?._id?.toString()
    const isStaff = isStaffRoles(session?.roles || session?.role)

    /* unpublished articles can only be previewed by author or staff */
    if (blog.status !== "published" && !isAuthor && !isStaff) {
        notFound()
    }

    /* increment view count asynchronously */
    await Blog.findByIdAndUpdate(blog._id, { $inc: { viewsCount: 1 } })

    /* check if active user already reported this blog */
    const existingReport = session?.userId && blog.status === "published" && !isAuthor
        ? await Report.exists({
              targetType: "blog",
              targetId: blog._id,
              reporter: session.userId,
          })
        : null

    /* formatted publication date */
    const publishedDate = blog.publishedAt
        ? new Date(blog.publishedAt).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
        })
        : new Date(blog.createdAt).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
        })

    const authorHandle = blog.author?.username || blog.author?._id?.toString()

    return (
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
            {/* article header */}
            <header className="space-y-6 border-b border-border pb-8">
                {/* tags and reading time badges */}
                <div className="flex flex-wrap items-center gap-2">
                    {blog.tags?.map((tag) => (
                        <Link
                            key={tag}
                            href={`${ROUTES.BLOGS}?tag=${encodeURIComponent(tag)}`}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-elevated border border-border text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                        >
                            #{tag}
                        </Link>
                    ))}
                    <span className="text-xs text-muted font-mono ml-1">
                        • {blog.readTimeMinutes} min read
                    </span>
                </div>

                {/* main article title */}
                <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
                    {blog.title}
                </h1>

                {/* article subtitle / excerpt */}
                {blog.excerpt && (
                    <p className="font-serif text-lg sm:text-xl text-muted leading-relaxed">
                        {blog.excerpt}
                    </p>
                )}

                {/* author profile byline */}
                <div className="flex items-center justify-between pt-2">
                    <Link
                        href={`/profile/${authorHandle}`}
                        className="flex items-center gap-3 group"
                    >
                        {/* author avatar thumbnail */}
                        <div className="h-11 w-11 rounded-full border border-border bg-surface-elevated overflow-hidden flex items-center justify-center shrink-0">
                            {blog.author?.avatar ? (
                                <img
                                    src={blog.author.avatar}
                                    alt={blog.author.name}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <span className="text-sm font-bold text-accent">
                                    {blog.author?.name?.[0]?.toUpperCase() || "A"}
                                </span>
                            )}
                        </div>

                        {/* author details */}
                        <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
                                {blog.author?.name}
                            </p>
                            <p className="text-xs text-muted">
                                Published {publishedDate} • {blog.viewsCount} reads
                            </p>
                        </div>
                    </Link>

                    {/* edit shortcut for post author */}
                    {isAuthor && (
                        <Link
                            href={`/write/${blog._id.toString()}`}
                            className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Edit Article
                        </Link>
                    )}
                </div>
            </header>

            {/*
              ssr article content delivery
              rendered directly from server as html without sending raw json to client
            */}
            <section
                className="editorial-prose max-w-none"
                dangerouslySetInnerHTML={{ __html: blog.content }}
            />

            {/* author sign-off footer card */}
            <footer className="pt-10 border-t border-border space-y-4">
                <div className="rounded-2xl border border-border bg-surface-elevated/70 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
                    <div className="h-14 w-14 rounded-full border border-border bg-surface overflow-hidden flex items-center justify-center shrink-0">
                        {blog.author?.avatar ? (
                            <img
                                src={blog.author.avatar}
                                alt={blog.author.name}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <span className="text-lg font-bold text-accent">
                                {blog.author?.name?.[0]?.toUpperCase() || "A"}
                            </span>
                        )}
                    </div>

                    <div className="space-y-1 flex-1">
                        <h3 className="font-serif text-lg font-semibold text-foreground">
                            Written by {blog.author?.name}
                        </h3>
                        {blog.author?.bio && (
                            <p className="text-xs text-muted leading-relaxed line-clamp-2">
                                {blog.author.bio}
                            </p>
                        )}
                    </div>

                    <Link
                        href={`/profile/${authorHandle}`}
                        className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors self-start sm:self-auto"
                    >
                        View Profile →
                    </Link>
                </div>

                {/* report blog control */}
                {blog.status === "published" && (
                    <div className="pt-4">
                        <ReportButton
                            targetType="blog"
                            targetId={blog._id.toString()}
                            redirectSlugPath={`/blog/${blog.slug}`}
                            isLoggedIn={Boolean(session?.userId)}
                            isAuthor={isAuthor}
                            alreadyReported={Boolean(existingReport)}
                        />
                    </div>
                )}
            </footer>
        </article>
    )
}
