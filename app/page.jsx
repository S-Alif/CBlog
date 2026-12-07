/**
 * discovery & editorial homepage — app/page.jsx
 *
 * literary magazine landing page showcasing platform originals, featured picks,
 * genre/tag browse pills, serialized stories, community essays, and a collapsible
 * development quick-reference drawer.
 */

import { Suspense } from "react"
import Link from "next/link"
import { connection } from "next/server"
import AppShell from "@/components/layout/app-shell"
import EditorialPageView from "@/components/layout/editorial-page-view"
import StoryCard from "@/components/discovery/story-card"
import BlogCard from "@/components/discovery/blog-card"
import PurchasedLibrarySection from "@/components/story/purchased-library-section"
import { getSession } from "@/lib/auth/session"
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import { getUserLibrary } from "@/lib/story/library"
import { getHomepageDiscoveryData } from "@/lib/discovery/queries"
import { buildPlatformPageMetadata } from "@/lib/seo/metadata"
import {
    AUTHOR_ROLES,
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
    hasAnyRole,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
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
        notes: "1 slot on Clockwork Harbor; owns Echoes of Neon.",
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
        notes: "Can approve/reject blogs and inspect escalated stories.",
    },
    {
        email: "curator@storyblogs.dev",
        roleSummary: "Content Curator",
        notes: "Manages Platform Originals, Picks, and /admin/seo.",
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
 * renders authenticated member status strip and purchased/unlocked library.
 *
 * @returns {Promise<JSX.Element|null>} member snapshot or null for guests
 */
async function MemberLibraryBanner() {
    const session = await getSession()
    const currentUser = session?.userId ? await getCurrentUser() : null

    if (!currentUser || !session?.userId) {
        return null
    }

    const { roles: activeRoles } = serializeUserRoles(currentUser)
    const isStaff = hasAnyRole(activeRoles, STAFF_ROLES)
    const isAuthor = hasAnyRole(activeRoles, AUTHOR_ROLES)
    const canViewWriterDashboard = hasPermission(activeRoles, PERMISSIONS.VIEW_OWN_ANALYTICS)
    const canFollowWriters = hasPermission(activeRoles, PERMISSIONS.FOLLOW_WRITER)
    const library = await getUserLibrary(currentUser._id.toString())

    return (
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-7 space-y-5 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-serif text-lg font-semibold text-foreground">
                        Welcome back, {currentUser.name}
                    </span>

                    {activeRoles.map((roleKey) => {
                        const badgeStyle = ROLE_BADGE_STYLES[roleKey] || ROLE_BADGE_STYLES[ROLES.READER]
                        const roleLabel = ROLE_LABELS[roleKey] || roleKey
                        return (
                            <span
                                key={roleKey}
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${badgeStyle}`}
                            >
                                {roleLabel}
                            </span>
                        )
                    })}

                    {library.subscription && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-success/30 bg-success/10 text-success">
                            Pass ({library.subscription.slotsRemaining}/{library.subscription.slotsLimit} slots)
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    {canFollowWriters && (
                        <Link
                            href={ROUTES.FOLLOWING}
                            className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                        >
                            Following Feed
                        </Link>
                    )}
                    {canViewWriterDashboard && (
                        <Link
                            href={ROUTES.WRITER_DASHBOARD}
                            className="rounded-lg border border-accent/35 bg-accent/10 px-3 py-1.5 text-accent font-semibold hover:bg-accent/15 transition-colors"
                        >
                            Dashboard
                        </Link>
                    )}
                    {isAuthor && (
                        <>
                            <Link
                                href={ROUTES.MY_BLOGS}
                                className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                My Blogs
                            </Link>
                            <Link
                                href={ROUTES.MY_STORIES}
                                className="rounded-lg border border-border px-3 py-1.5 text-foreground hover:border-accent hover:text-accent transition-colors"
                            >
                                My Stories
                            </Link>
                        </>
                    )}
                    {isStaff && (
                        <Link
                            href={ROUTES.ADMIN_ROOT}
                            className="rounded-lg border border-brass/35 bg-brass-surface px-3 py-1.5 text-brass font-semibold hover:opacity-90 transition-opacity"
                        >
                            Staff Portal →
                        </Link>
                    )}
                </div>
            </div>

            <PurchasedLibrarySection
                library={library}
                emptyMessage="Stories, chapters, and monthly pass slots you unlock will appear here."
            />
        </section>
    )
}

/**
 * renders curated spotlights, taxonomy bar, popular stories, latest blogs, and dev drawer.
 *
 * @returns {Promise<JSX.Element>} rendered discovery catalog sections
 */
async function HomepageFeedContent() {
    await connection()

    let discovery = {
        platformOriginals: [],
        featuredPicks: [],
        popularStories: [],
        latestBlogs: [],
        topGenres: [],
        topTags: [],
    }

    try {
        discovery = await getHomepageDiscoveryData()
    } catch {
        /* render empty states cleanly if db is offline during build */
    }

    const spotlightStories = [
        ...discovery.platformOriginals,
        ...discovery.featuredPicks,
    ].slice(0, 4)

    const showDevDrawer = !isProductionEnv()

    return (
        <div className="space-y-16">
            {/* curated platform originals & featured writer picks */}
            {spotlightStories.length > 0 && (
                <section className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-t-2 border-foreground/85 pt-4">
                        <div className="space-y-1">
                            <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                                Editorial Selection
                            </span>
                            <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                                Curated Spotlight
                            </h2>
                        </div>

                        <div className="flex items-center gap-4 text-xs font-medium">
                            <Link
                                href={`${ROUTES.STORIES}?filter=originals`}
                                className="text-muted hover:text-foreground transition-colors"
                            >
                                Originals
                            </Link>
                            <Link
                                href={`${ROUTES.STORIES}?filter=featured`}
                                transitionTypes={["nav-forward"]}
                                className="text-accent hover:text-accent-hover transition-colors font-semibold"
                            >
                                All Featured Picks →
                            </Link>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-6">
                        {spotlightStories.map((story) => (
                            <StoryCard
                                key={story._id.toString()}
                                story={story}
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* browse by genre & topic index */}
            {(discovery.topGenres.length > 0 || discovery.topTags.length > 0) && (
                <section className="rounded-2xl border border-border bg-surface-elevated/70 p-6 sm:p-7 grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                                Fiction Genres
                            </h2>
                            <Link
                                href={ROUTES.STORIES}
                                className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                            >
                                Browse All →
                            </Link>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {discovery.topGenres.map((genreItem) => (
                                <Link
                                    key={genreItem.name}
                                    href={`${ROUTES.STORIES}?genre=${encodeURIComponent(genreItem.name)}`}
                                    className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    {genreItem.name} <span className="text-muted">({genreItem.count})</span>
                                </Link>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                                Essay Topics
                            </h2>
                            <Link
                                href={ROUTES.BLOGS}
                                className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                            >
                                Browse All →
                            </Link>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {discovery.topTags.map((tagItem) => (
                                <Link
                                    key={tagItem.name}
                                    href={`${ROUTES.BLOGS}?tag=${encodeURIComponent(tagItem.name)}`}
                                    className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                                >
                                    #{tagItem.name} <span className="text-muted">({tagItem.count})</span>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* popular serialized stories feed */}
            <section className="space-y-6">
                <div className="flex items-end justify-between border-t-2 border-foreground/85 pt-4">
                    <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Serialized Fiction
                        </span>
                        <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                            Popular Stories
                        </h2>
                    </div>

                    <Link
                        href={ROUTES.STORIES}
                        transitionTypes={["nav-forward"]}
                        className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors"
                    >
                        All Stories →
                    </Link>
                </div>

                {discovery.popularStories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">
                        No published stories yet. Sign in as a writer or run <code className="px-1.5 py-0.5 rounded bg-surface-elevated border border-border text-foreground">npm run seed</code>.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {discovery.popularStories.map((story) => (
                            <StoryCard
                                key={story._id.toString()}
                                story={story}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* latest community free blogs */}
            <section className="space-y-6">
                <div className="flex items-end justify-between border-t-2 border-foreground/85 pt-4">
                    <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                            Community Perspectives
                        </span>
                        <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                            Latest Free Blogs
                        </h2>
                    </div>

                    <Link
                        href={ROUTES.BLOGS}
                        transitionTypes={["nav-forward"]}
                        className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors"
                    >
                        All Essays →
                    </Link>
                </div>

                {discovery.latestBlogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">
                        No published articles yet. Visit <Link href={ROUTES.WRITE_BLOG} className="text-accent underline">Write Blog</Link> to draft the first post.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {discovery.latestBlogs.map((blog) => (
                            <BlogCard
                                key={blog._id.toString()}
                                blog={blog}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* collapsible dev onboarding directory shown only outside production */}
            {showDevDrawer && (
                <details className="rounded-xl border border-border bg-surface p-5 space-y-4">
                    <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-muted hover:text-foreground transition-colors">
                        Developer Quick Reference: Seeded Accounts, Coupons &amp; Routes (Non-Production Only)
                    </summary>

                    <div className="space-y-4 pt-3 border-t border-border">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                            <span>
                                Seed database with <code className="px-1.5 py-0.5 rounded bg-surface-elevated border border-border text-foreground">npm run seed</code> — check terminal output for shared password.
                            </span>
                            <span className="font-mono">
                                Coupons: HARBOR20, NEON15
                            </span>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs font-medium">
                            <Link
                                href={ROUTES.ADMIN_ROOT}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_USERS}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/users
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_FINANCE}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/finance
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_MODERATION}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/moderation
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_REPORTS}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/reports
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_STORIES}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/stories
                            </Link>
                            <Link
                                href={ROUTES.ADMIN_SEO}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /admin/seo
                            </Link>
                            <Link
                                href={ROUTES.WRITE_BLOG}
                                className="rounded-lg border border-border px-2.5 py-1 hover:border-accent hover:text-accent transition-colors"
                            >
                                /write
                            </Link>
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
                    </div>
                </details>
            )}
        </div>
    )
}

/**
 * public homepage shell combining masthead, asymmetric editorial hero, member library, and feeds.
 *
 * @returns {JSX.Element} homepage route view
 */
export default function HomePage() {
    return (
        <AppShell>
            <EditorialPageView>
                <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
                {/* asymmetric magazine hero */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                    {/* primary editorial pitch & search */}
                    <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-8 sm:p-10 flex flex-col justify-between gap-7">
                        <div className="space-y-4">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border border-brass/30 bg-brass-surface text-brass">
                                Independent Publishing
                            </span>

                            <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.08]">
                                Stories worth owning. Essays free to share.
                            </h1>

                            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-xl">
                                Discover long-form community articles at zero cost, sample opening chapters freely, and read protected serialized novels that pay authors 70% directly.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <form
                                action={ROUTES.STORIES}
                                method="GET"
                                className="flex flex-col sm:flex-row gap-2.5"
                            >
                                <input
                                    type="search"
                                    name="q"
                                    placeholder="Search serialized fiction, genres, or keywords..."
                                    aria-label="Search StoryBlogs"
                                    className="flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                                />
                                <button
                                    type="submit"
                                    className="rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer"
                                >
                                    Search Catalog
                                </button>
                            </form>

                            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium">
                                <Link
                                    href={ROUTES.STORIES}
                                    transitionTypes={["nav-forward"]}
                                    className="text-foreground hover:text-accent transition-colors"
                                >
                                    Browse Stories →
                                </Link>
                                <Link
                                    href={ROUTES.BLOGS}
                                    transitionTypes={["nav-forward"]}
                                    className="text-foreground hover:text-accent transition-colors"
                                >
                                    Read Free Blogs →
                                </Link>
                                <Link
                                    href={ROUTES.WRITE_BLOG}
                                    className="text-muted hover:text-foreground transition-colors"
                                >
                                    Publish Your Writing →
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* editorial pass folio */}
                    <aside className="lg:col-span-5 rounded-2xl border border-border bg-surface-elevated p-8 flex flex-col justify-between gap-6">
                        <div className="space-y-3">
                            <span className="text-[11px] font-semibold uppercase tracking-widest text-brass">
                                Monthly Reader Pass
                            </span>
                            <div className="flex items-baseline gap-1.5">
                                <span className="font-serif text-4xl font-semibold text-foreground">
                                    $3.99
                                </span>
                                <span className="text-xs text-muted">
                                    / month • cancel anytime
                                </span>
                            </div>
                            <p className="text-xs text-foreground-secondary leading-relaxed">
                                Receive 3 story unlock slots each billing cycle. Short serials unlock in full; longer sagas unlock 3 chapters per slot.
                            </p>
                        </div>

                        <ul className="space-y-2 text-xs text-foreground-secondary border-t border-border pt-4">
                            <li className="flex items-center gap-2">
                                <span className="text-accent font-bold">✓</span>
                                <span>3 flexible story unlock slots every month</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="text-accent font-bold">✓</span>
                                <span>15% bundle discount on full book purchases</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="text-accent font-bold">✓</span>
                                <span>Direct 70% creator share on writer works</span>
                            </li>
                        </ul>

                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                href={ROUTES.SUBSCRIBE}
                                className="flex-1 text-center rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs"
                            >
                                Get Monthly Pass
                            </Link>
                            <Link
                                href={ROUTES.SIGNUP}
                                className="rounded-lg border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-foreground hover:border-border-hover hover:bg-surface-hover transition-colors"
                            >
                                Join Free
                            </Link>
                        </div>
                    </aside>
                </section>

                {/* active member library snapshot */}
                <Suspense fallback={null}>
                    <MemberLibraryBanner />
                </Suspense>

                {/* curated spotlights, genres/tags, stories & blogs feeds */}
                <Suspense
                    fallback={
                        <div className="py-12 text-center text-sm text-muted">
                            Loading featured stories and latest essays...
                        </div>
                    }
                >
                    <HomepageFeedContent />
                </Suspense>
                </div>
            </EditorialPageView>
        </AppShell>
    )
}
