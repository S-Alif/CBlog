/**
 * onboarding & test hub homepage — app/page.jsx
 *
 * temporary developer-friendly landing portal providing active session status,
 * quick navigation across writer/staff workspaces, and live links to seeded
 * stories and blog articles until full discovery (#14) is built.
 */

import { Suspense } from "react"
import Link from "next/link"
import connectToDatabase from "@/lib/db/connect"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import User from "@/lib/db/models/user"
import { getSession } from "@/lib/auth/session"
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { logoutAction } from "@/lib/actions/auth/logout-action"
import { getUserLibrary } from "@/lib/story/library"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import PurchasedLibrarySection from "@/components/story/purchased-library-section"
import {
    AUTHOR_ROLES,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
    hasAnyRole,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { BLOG_STATUS, STORY_STATUS } from "@/lib/constants/content"
import { isProductionEnv } from "@/lib/constants/server-env"

export const instant = false

/**
 * loads admin-configured seo and opengraph metadata for the homepage.
 *
 * @returns {Promise<Object>} next.js page metadata
 */
export async function generateMetadata() {
    return buildPlatformPageMetadata(ROUTES.HOME)
}

const ONBOARDING_TEST_ACCOUNTS = [
    {
        email: "reader@storyblogs.dev",
        roleSummary: "Reader (Active Pass + Purchase)",
        notes: "1 subscription slot on Clockwork Harbor; owns Echoes of Neon.",
    },
    {
        email: "reader2@storyblogs.dev",
        roleSummary: "Reader (Free Account)",
        notes: "Test paywalls, coupons (HARBOR20 / NEON15), and Stripe checkout.",
    },
    {
        email: "writer@storyblogs.dev",
        roleSummary: "Writer (2/2 Free Previews Used)",
        notes: "Owns published/pending/revision/draft blogs & 3 stories.",
    },
    {
        email: "writer2@storyblogs.dev",
        roleSummary: "Writer (Second Author)",
        notes: "Owns Echoes of Neon and a pending blog report.",
    },
    {
        email: "editor@storyblogs.dev",
        roleSummary: "Editor",
        notes: "Can request revisions on blogs and view reports queue.",
    },
    {
        email: "moderator@storyblogs.dev",
        roleSummary: "Moderator",
        notes: "Can approve/reject blogs and inspect escalated story manuscripts.",
    },
    {
        email: "curator@storyblogs.dev",
        roleSummary: "Content Curator",
        notes: "Manages Platform Originals (/admin/stories) & Featured Picks.",
    },
    {
        email: "support@storyblogs.dev",
        roleSummary: "Support Specialist",
        notes: "Staff portal entry; restricted from editorial & story actions.",
    },
    {
        email: "finance@storyblogs.dev",
        roleSummary: "Finance Manager",
        notes: "Staff portal entry for financial team clearance checks.",
    },
    {
        email: "admin@storyblogs.dev",
        roleSummary: "Administrator",
        notes: "Full platform permissions across /write and /admin routes.",
    },
    {
        email: "tempmod@storyblogs.dev",
        roleSummary: "Writer + Temp Moderator (+7d)",
        notes: "Blocks self-moderation on own pending blog; moderates others.",
    },
    {
        email: "banned@storyblogs.dev",
        roleSummary: "Reader (Banned)",
        notes: "Verifies suspended user rejection on login and actions.",
    },
]

/**
 * loads session user info and database catalog links inside suspense.
 *
 * @returns {Promise<JSX.Element>} rendered dashboard body
 */
async function HomeDashboardContent() {
    const session = await getSession()
    const currentUser = session?.userId ? await getCurrentUser() : null

    const serializedRoles = currentUser
        ? serializeUserRoles(currentUser)
        : {
            roles: session?.roles || [],
            primaryRole: session?.role || ROLES.READER,
        }

    const activeRoles = serializedRoles.roles
    const isLoggedIn = Boolean(currentUser && session?.userId)
    const isStaff = isLoggedIn && hasAnyRole(activeRoles, STAFF_ROLES)
    const isAuthor = isLoggedIn && hasAnyRole(activeRoles, AUTHOR_ROLES)

    await connectToDatabase()

    /* expose drafts/pending articles to authors or staff for quick review testing */
    const blogQuery = isStaff
        ? {}
        : isLoggedIn
            ? {
                $or: [
                    { status: BLOG_STATUS.PUBLISHED },
                    { author: currentUser._id },
                ],
            }
            : { status: BLOG_STATUS.PUBLISHED }

    const storyQuery = isStaff
        ? {}
        : isLoggedIn
            ? {
                $or: [
                    { status: STORY_STATUS.PUBLISHED },
                    { author: currentUser._id },
                ],
            }
            : { status: STORY_STATUS.PUBLISHED }

    const [blogs, stories, library] = await Promise.all([
        Blog.find(blogQuery)
            .populate("author", "name username")
            .sort({ updatedAt: -1 })
            .limit(8)
            .lean(),
        Story.find(storyQuery)
            .populate("author", "name username")
            .sort({ isFeatured: -1, updatedAt: -1 })
            .limit(8)
            .lean(),
        isLoggedIn ? getUserLibrary(currentUser._id.toString()) : null,
    ])

    const showDevTestPanel = !isProductionEnv()

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-10">
            {/* top navigation & active session bar */}
            <header className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            StoryBlogs
                        </h1>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-border bg-background text-muted">
                            Dev Onboarding Hub
                        </span>
                    </div>
                    <p className="text-sm text-muted">
                        Read free essays, unlock serialized fiction, and test every role workflow.
                    </p>
                </div>

                {/* user session actions */}
                <div className="flex flex-wrap items-center gap-3">
                    {isLoggedIn ? (
                        <>
                            <div className="flex flex-wrap items-center gap-2 pr-2 border-r border-border">
                                <span className="text-xs font-semibold text-foreground">
                                    {currentUser.name}
                                </span>
                                {activeRoles.map((roleKey) => {
                                    const badgeStyle = ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                                    const roleLabel = ROLE_LABELS[roleKey] || roleKey
                                    return (
                                        <span
                                            key={roleKey}
                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeStyle}`}
                                        >
                                            {roleLabel}
                                        </span>
                                    )
                                })}
                                {library?.subscription && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border border-success/30 bg-success/10 text-success">
                                        Pass ({library.subscription.slotsRemaining}/{library.subscription.slotsLimit} slots)
                                    </span>
                                )}
                            </div>

                            <Link
                                href={`/profile/${currentUser.username || currentUser._id.toString()}`}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                            >
                                Profile
                            </Link>

                            <Link
                                href={ROUTES.SETTINGS}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
                            >
                                Settings
                            </Link>

                            <form action={logoutAction}>
                                <button
                                    type="submit"
                                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 transition-colors cursor-pointer"
                                >
                                    Sign Out
                                </button>
                            </form>
                        </>
                    ) : (
                        <>
                            <Link
                                href={ROUTES.LOGIN}
                                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
                            >
                                Sign In
                            </Link>
                            <Link
                                href={ROUTES.SIGNUP}
                                className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface-hover transition-colors"
                            >
                                Create Account
                            </Link>
                        </>
                    )}
                </div>
            </header>

            {/* quick route navigation by workspace */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* reader & membership links */}
                <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                            Reader &amp; Membership
                        </h2>
                        {library?.subscription && (
                            <span className="text-[11px] font-medium text-success">
                                Active ({library.subscription.slotsRemaining}/{library.subscription.slotsLimit} slots)
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                        <Link
                            href={ROUTES.SUBSCRIBE}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            {library?.subscription ? "Monthly Pass Details →" : "$3.99/mo Pass →"}
                        </Link>
                        <Link
                            href={ROUTES.LOGIN}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Switch Account
                        </Link>
                        <Link
                            href={ROUTES.FORGOT_PASSWORD}
                            className="rounded-lg border border-border px-3 py-1.5 text-muted hover:text-foreground transition-colors"
                        >
                            Password Reset
                        </Link>
                    </div>
                </div>

                {/* creator studio links */}
                <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                            Creator Studio
                        </h2>
                        <span className="text-[11px] text-muted">
                            {isAuthor ? "Unlocked" : "Writer / Curator / Admin"}
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                        <Link
                            href={ROUTES.WRITE_BLOG}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Write Blog
                        </Link>
                        <Link
                            href={ROUTES.MY_BLOGS}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            My Blogs
                        </Link>
                        <Link
                            href={ROUTES.WRITE_STORY}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            New Story
                        </Link>
                        <Link
                            href={ROUTES.MY_STORIES}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            My Stories
                        </Link>
                    </div>
                </div>

                {/* staff portal links */}
                <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                            Staff Operations Hub
                        </h2>
                        <span className="text-[11px] text-muted">
                            {isStaff ? "Staff Access" : "Staff Only"}
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                        <Link
                            href={ROUTES.ADMIN_MODERATION}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Blog Queue
                        </Link>
                        <Link
                            href={ROUTES.ADMIN_REPORTS}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Reports
                        </Link>
                        <Link
                            href={ROUTES.ADMIN_STORIES}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Platform &amp; Picks
                        </Link>
                        <Link
                            href={ROUTES.ADMIN_SEO}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            SEO &amp; Meta
                        </Link>
                    </div>
                </div>
            </section>

            {/* logged-in reader's purchased stories & unlocked chapters */}
            {isLoggedIn && library && (
                <section className="space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <div>
                            <h2 className="text-lg font-semibold text-foreground">
                                My Purchased Library ({library.totalUnlockedCount})
                            </h2>
                            <p className="text-xs text-muted">
                                Stories, individual chapters, and monthly pass slots unlocked on your account.
                            </p>
                        </div>
                    </div>

                    <PurchasedLibrarySection
                        library={library}
                        emptyMessage="No stories or chapters purchased yet on this account."
                    />
                </section>
            )}

            {/* serialized stories catalog preview */}
            <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                        <h2 className="text-lg font-semibold text-foreground">
                            Serialized Stories ({stories.length})
                        </h2>
                        <p className="text-xs text-muted">
                            Includes free previews, paid chapters, Platform Originals, and an escalated sample.
                        </p>
                    </div>
                </div>

                {stories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
                        No stories found yet. Run <code className="px-1.5 py-0.5 rounded bg-surface border border-border text-foreground">npm run seed</code> to populate sample data.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {stories.map((story) => (
                            <div
                                key={story._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {story.isPlatformStory && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-warning/30 bg-warning/10 text-warning">
                                                Platform Original
                                            </span>
                                        )}
                                        {story.isFeatured && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border border-accent/30 bg-accent/10 text-accent">
                                                Platform Pick
                                            </span>
                                        )}
                                        {story.isFreePreview && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-success/30 bg-success/10 text-success">
                                                Ch. 1 Free
                                            </span>
                                        )}
                                        {story.isFlaggedForReview && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-destructive/30 bg-destructive/10 text-destructive">
                                                Flagged ({story.reportCount})
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-base font-bold text-foreground">
                                        <Link
                                            href={`/story/${story.slug}`}
                                            className="hover:text-accent transition-colors"
                                        >
                                            {story.title}
                                        </Link>
                                    </h3>

                                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                                        {story.synopsis}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-border text-xs text-muted">
                                    <span>
                                        By {story.author?.name || "Unknown"} • {story.chaptersCount || 0} chapters
                                    </span>

                                    <div className="flex items-center gap-3 font-medium">
                                        <Link
                                            href={`/story/${story.slug}/chapter/1`}
                                            className="text-foreground hover:text-accent transition-colors"
                                        >
                                            Read Ch. 1
                                        </Link>
                                        <Link
                                            href={`/story/${story.slug}`}
                                            className="text-accent hover:text-accent-hover transition-colors"
                                        >
                                            Overview →
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* blog articles feed preview */}
            <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                        <h2 className="text-lg font-semibold text-foreground">
                            Articles &amp; Moderation Samples ({blogs.length})
                        </h2>
                        <p className="text-xs text-muted">
                            Free articles across published, pending, needs revision, and draft states.
                        </p>
                    </div>
                </div>

                {blogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">
                        No articles found yet. Run <code className="px-1.5 py-0.5 rounded bg-surface border border-border text-foreground">npm run seed</code> to create sample articles.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {blogs.map((blog) => (
                            <div
                                key={blog._id.toString()}
                                className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider border border-border bg-background text-muted">
                                            {blog.status.replace("_", " ")}
                                        </span>
                                        <span className="text-[11px] text-muted">
                                            {blog.readTimeMinutes || 1} min read
                                        </span>
                                    </div>

                                    <h3 className="text-base font-bold text-foreground">
                                        <Link
                                            href={`/blog/${blog.slug}`}
                                            className="hover:text-accent transition-colors"
                                        >
                                            {blog.title}
                                        </Link>
                                    </h3>

                                    {blog.excerpt && (
                                        <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                                            {blog.excerpt}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-border text-xs text-muted">
                                    <span>
                                        By {blog.author?.name || "Unknown"}
                                    </span>

                                    <Link
                                        href={`/blog/${blog.slug}`}
                                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                                    >
                                        Open Article →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* dev-only onboarding account directory */}
            {showDevTestPanel && (
                <section className="rounded-xl border border-border bg-surface p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
                        <div>
                            <h2 className="text-sm font-semibold text-foreground">
                                Seeded Test Accounts Reference (Development Only)
                            </h2>
                            <p className="text-xs text-muted">
                                Run <code className="px-1.5 py-0.5 rounded bg-background border border-border text-foreground">npm run seed</code> or <code className="px-1.5 py-0.5 rounded bg-background border border-border text-foreground">npm run seed -- --reset</code> to see the shared test password in terminal output.
                            </p>
                        </div>
                        <span className="text-xs font-mono text-muted">
                            Coupons: HARBOR20, NEON15
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {ONBOARDING_TEST_ACCOUNTS.map((account) => (
                            <div
                                key={account.email}
                                className="rounded-lg border border-border bg-background p-3 space-y-1"
                            >
                                <div className="text-xs font-mono font-semibold text-foreground truncate">
                                    {account.email}
                                </div>
                                <div className="text-[11px] font-medium text-accent">
                                    {account.roleSummary}
                                </div>
                                <p className="text-[11px] text-muted leading-snug">
                                    {account.notes}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    )
}

/**
 * homepage entrypoint component wrapped in suspense for cacheComponents.
 *
 * @returns {JSX.Element} landing page container
 */
export default function HomePage() {
    return (
        <Suspense
            fallback={
                <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 text-center text-sm text-muted">
                    Loading StoryBlogs workspace...
                </div>
            }
        >
            <HomeDashboardContent />
        </Suspense>
    )
}
