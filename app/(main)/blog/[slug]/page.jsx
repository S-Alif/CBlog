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
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import {
    PERMISSIONS,
    hasPermission,
    isStaffRoles,
} from "@/lib/constants/roles"
import { BLOG_STATUS } from "@/lib/constants/content"
import { getThreadedCommentsForTarget } from "@/lib/comment/queries"
import { getFollowSummary } from "@/lib/follow/queries"
import {
    buildContentSeoMetadata,
    getGlobalFallbackOgImage,
} from "@/lib/seo/metadata"
import { ROUTES } from "@/lib/constants/routes"
import ReportButton from "@/components/report/report-button"
import CommentSection from "@/components/comment/comment-section"
import FollowButton from "@/components/follow/follow-button"
import EditorialPageView from "@/components/layout/editorial-page-view"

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

    /* load report state, live commenter/follow clearance, and threaded comments in parallel */
    const [
        existingReport,
        currentUser,
        commentsData,
        authorFollowSummary,
    ] = await Promise.all([
        session?.userId && blog.status === "published" && !isAuthor
            ? Report.exists({
                  targetType: "blog",
                  targetId: blog._id,
                  reporter: session.userId,
              })
            : null,
        session?.userId ? getCurrentUser() : null,
        blog.status === "published"
            ? getThreadedCommentsForTarget({
                  targetType: "blog",
                  targetId: blog._id.toString(),
                  contentAuthorId: blog.author?._id?.toString() || null,
                  viewerId: session?.userId || null,
              })
            : Promise.resolve({
                  totalVisibleCount: 0,
                  threads: [],
              }),
        blog.author?._id
            ? getFollowSummary({
                  targetUserId: blog.author._id.toString(),
                  viewerId: session?.userId || null,
              })
            : Promise.resolve({
                  followersCount: 0,
                  followingCount: 0,
                  isFollowing: false,
              }),
    ])

    const isActiveViewer = Boolean(currentUser && !currentUser.isBanned)
    const liveRoles = isActiveViewer ? serializeUserRoles(currentUser).roles : []
    const canComment = hasPermission(liveRoles, PERMISSIONS.CREATE_COMMENT)
    const canFlagComments = hasPermission(liveRoles, PERMISSIONS.CREATE_REPORT)
    const canModerateComments = hasPermission(liveRoles, PERMISSIONS.MODERATE_COMMENTS)
    const canFollowAuthor = hasPermission(liveRoles, PERMISSIONS.FOLLOW_WRITER)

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
        <EditorialPageView transitionKey={blog.slug}>
            <article className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
                {/* top reading navigation strip */}
                <nav
                    aria-label="Article breadcrumb"
                    className="flex items-center justify-between gap-3 text-xs text-muted border-b border-border pb-4"
                >
                    <Link
                        href={ROUTES.BLOGS}
                        transitionTypes={["nav-back"]}
                        className="font-medium hover:text-foreground transition-colors"
                    >
                        ← Blogs &amp; Essays
                    </Link>

                <span className="font-mono text-[11px]">
                    {blog.readTimeMinutes} min read • {blog.viewsCount} reads
                </span>
            </nav>

            {/* article masthead & byline */}
            <header className="space-y-6 pb-2">
                {/* tags row */}
                {blog.tags?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        {blog.tags.map((tag) => (
                            <Link
                                key={tag}
                                href={`${ROUTES.BLOGS}?tag=${encodeURIComponent(tag)}`}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-elevated border border-border text-foreground-secondary hover:border-accent hover:text-accent transition-colors"
                            >
                                #{tag}
                            </Link>
                        ))}
                    </div>
                )}

                {/* main article title */}
                <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
                    {blog.title}
                </h1>

                {/* article subtitle / excerpt */}
                {blog.excerpt && (
                    <p className="font-serif text-lg sm:text-xl text-foreground-secondary leading-relaxed">
                        {blog.excerpt}
                    </p>
                )}

                {/* author profile byline */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border/80">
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
                                Published {publishedDate}
                            </p>
                        </div>
                    </Link>

                    {/* follow writer or edit shortcut for post author */}
                    {isAuthor ? (
                        <Link
                            href={`/write/${blog._id.toString()}`}
                            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Edit Article
                        </Link>
                    ) : (
                        blog.author?._id && (
                            <FollowButton
                                targetUserId={blog.author._id.toString()}
                                authorName={blog.author.name}
                                redirectPath={`/blog/${blog.slug}`}
                                initialIsFollowing={authorFollowSummary.isFollowing}
                                initialFollowersCount={authorFollowSummary.followersCount}
                                isLoggedIn={isActiveViewer}
                                isSelf={false}
                                canFollow={canFollowAuthor}
                                variant="compact"
                            />
                        )
                    )}
                </div>
            </header>

            {/*
              ssr article content delivery
              rendered inside a calm elevated paper folio at optimal 65-72ch reading measure
            */}
            <section
                className="editorial-prose max-w-none rounded-2xl border border-border bg-surface px-6 py-8 sm:px-11 sm:py-12 shadow-2xs"
                dangerouslySetInnerHTML={{ __html: blog.content }}
            />

            {/* quiet colophon mark */}
            <div
                aria-hidden="true"
                className="text-center text-xs tracking-[0.45em] text-muted select-none pt-1"
            >
                •••
            </div>

            {/* author sign-off footer card */}
            <footer className="space-y-6">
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
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                            Written By
                        </p>
                        <h3 className="font-serif text-lg font-semibold text-foreground">
                            {blog.author?.name}
                        </h3>
                        {blog.author?.bio && (
                            <p className="text-xs text-muted leading-relaxed line-clamp-2">
                                {blog.author.bio}
                            </p>
                        )}
                    </div>

                    <Link
                        href={`/profile/${authorHandle}`}
                        className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors self-start sm:self-auto"
                    >
                        View Profile →
                    </Link>
                </div>

                {/* archive return & moderation report controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                    <Link
                        href={ROUTES.BLOGS}
                        transitionTypes={["nav-back"]}
                        className="text-xs font-medium text-muted hover:text-accent transition-colors"
                    >
                        ← Explore More Blogs
                    </Link>

                    {blog.status === "published" && (
                        <ReportButton
                            targetType="blog"
                            targetId={blog._id.toString()}
                            redirectSlugPath={`/blog/${blog.slug}`}
                            isLoggedIn={Boolean(session?.userId)}
                            isAuthor={isAuthor}
                            alreadyReported={Boolean(existingReport)}
                        />
                    )}
                </div>
            </footer>

            {/* threaded reader discussion */}
            {blog.status === "published" && (
                <CommentSection
                    targetType="blog"
                    targetId={blog._id.toString()}
                    redirectPath={`/blog/${blog.slug}`}
                    initialTotalCount={commentsData.totalVisibleCount}
                    initialThreads={commentsData.threads}
                    isLoggedIn={isActiveViewer}
                    canComment={canComment}
                    canFlag={canFlagComments}
                    canModerate={canModerateComments}
                />
            )}
            </article>
        </EditorialPageView>
    )
}
