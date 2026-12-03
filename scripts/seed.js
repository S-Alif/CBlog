/**
 * database onboarding & test data seeder — scripts/seed.js
 *
 * creates idempotent sample users across all 8 roles (plus temporary-role
 * and banned accounts), blogs in every moderation state, aes-256-gcm encrypted
 * stories and chapters, coupons, stripe-compatible purchases/subscriptions, and reports.
 *
 * usage:
 *   npm run seed            (upserts cleanly by email/slug without wiping existing records)
 *   npm run seed -- --reset (wipes all collections first and inserts a fresh dataset)
 */

import mongoose from "mongoose"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import Blog from "@/lib/db/models/blog"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import Coupon from "@/lib/db/models/coupon"
import Report from "@/lib/db/models/report"
import Purchase from "@/lib/db/models/purchase"
import Subscription from "@/lib/db/models/subscription"
import PageMeta from "@/lib/db/models/page-meta"
import { hashPassword } from "@/lib/auth/password"
import { toDbRoleCode, toDbRoleCodes } from "@/lib/auth/role-mapper"
import { encryptStoryContent } from "@/lib/crypto/encryption"
import { calculateReadingMetrics } from "@/lib/utils/content"
import { ROLES } from "@/lib/constants/roles"
import { BLOG_STATUS, CHAPTER_STATUS, STORY_STATUS } from "@/lib/constants/content"
import { PRICING_CONSTANTS } from "@/lib/constants/pricing"
import { PLATFORM_SEO_PAGES } from "@/lib/constants/seo"
import { isProductionEnv } from "@/lib/constants/server-env"
import { getEnvVariable } from "@/lib/utils/env"

const DEFAULT_TEST_PASSWORD = getEnvVariable("SEED_USER_PASSWORD", "Test@1234")
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const UPSERT_OPTIONS = {
    upsert: true,
    returnDocument: "after",
    runValidators: true,
    setDefaultsOnInsert: true,
}

const SEED_USERS = [
    {
        key: "reader",
        name: "Maya Lin",
        username: "mayareads",
        email: "reader@storyblogs.dev",
        roleKeys: [ROLES.READER],
        bio: "avid speculative fiction reader with an active monthly reading pass.",
        isEmailVerified: true,
    },
    {
        key: "reader2",
        name: "Noah Brooks",
        username: "noahreads",
        email: "reader2@storyblogs.dev",
        roleKeys: [ROLES.READER],
        bio: "exploring free previews, coupons, and new serialized stories.",
        isEmailVerified: true,
    },
    {
        key: "writer",
        name: "Elena Vance",
        username: "elenavance",
        email: "writer@storyblogs.dev",
        roleKeys: [ROLES.WRITER],
        bio: "fiction writer and essayist exploring slow worldbuilding and mystery.",
        isEmailVerified: true,
        warningsCount: 1,
    },
    {
        key: "writer2",
        name: "Julian Mercer",
        username: "jmercer",
        email: "writer2@storyblogs.dev",
        roleKeys: [ROLES.WRITER],
        bio: "systems engineer writing about calm software and cyberpunk noir.",
        isEmailVerified: true,
    },
    {
        key: "editor",
        name: "Clara Reed",
        username: "clarareed",
        email: "editor@storyblogs.dev",
        roleKeys: [ROLES.EDITOR],
        bio: "editorial quality reviewer helping writers refine submitted essays.",
        isEmailVerified: true,
    },
    {
        key: "moderator",
        name: "Marcus Thorne",
        username: "mthorne",
        email: "moderator@storyblogs.dev",
        roleKeys: [ROLES.MODERATOR],
        bio: "trust & safety moderator reviewing publication queues and escalated reports.",
        isEmailVerified: true,
    },
    {
        key: "support",
        name: "Priya Nair",
        username: "priyasupport",
        email: "support@storyblogs.dev",
        roleKeys: [ROLES.SUPPORT],
        bio: "member support specialist handling auth and account recovery inquiries.",
        isEmailVerified: true,
    },
    {
        key: "finance",
        name: "David Park",
        username: "davidfinance",
        email: "finance@storyblogs.dev",
        roleKeys: [ROLES.FINANCE],
        bio: "financial operations lead tracking payouts, splits, and billing audits.",
        isEmailVerified: true,
    },
    {
        key: "curator",
        name: "Sora Takahashi",
        username: "soracurator",
        email: "curator@storyblogs.dev",
        roleKeys: [ROLES.CURATOR],
        bio: "editorial curator managing platform originals and spotlight selections.",
        isEmailVerified: true,
    },
    {
        key: "admin",
        name: "Alex Rivera",
        username: "alexadmin",
        email: "admin@storyblogs.dev",
        roleKeys: [ROLES.ADMIN],
        bio: "platform administrator overseeing governance, curation, and operations.",
        isEmailVerified: true,
    },
    {
        key: "tempmod",
        name: "Devon Cole",
        username: "devoncole",
        email: "tempmod@storyblogs.dev",
        roleKeys: [ROLES.WRITER],
        temporaryRoleGrants: [
            {
                roleKey: ROLES.MODERATOR,
                offsetDays: 7,
                reason: "weekend moderation coverage test grant",
            },
            {
                roleKey: ROLES.CURATOR,
                offsetDays: -2,
                reason: "expired curator trial to verify expiry filtering",
            },
        ],
        bio: "writer carrying an active temporary moderator grant alongside base role.",
        isEmailVerified: true,
    },
    {
        key: "banned",
        name: "Blocked Account",
        username: "banneduser",
        email: "banned@storyblogs.dev",
        roleKeys: [ROLES.READER],
        bio: "suspended account used to verify auth and session blocking.",
        isEmailVerified: true,
        isBanned: true,
        banReason: "repeated spam submissions during automated testing",
    },
]

const SEED_BLOGS = [
    {
        title: "The Craft of Slow Worldbuilding",
        slug: "the-craft-of-slow-worldbuilding",
        authorKey: "writer",
        status: BLOG_STATUS.PUBLISHED,
        tags: [
            "craft",
            "worldbuilding",
            "fiction",
        ],
        excerpt: "Why withholding lore for three chapters builds stronger reader curiosity than a ten-page prologue.",
        content: [
            "<p>Every memorable setting feels lived-in before anyone explains the map. When characters argue over the price of lantern oil instead of reciting dynastic history, the reader immediately trusts the world.</p>",
            "<h2>Lead With Friction, Not Encyclopedias</h2>",
            "<p>A customs clerk stamps a faded manifest while rain leaks through copper flashing. One sentence establishes climate, bureaucracy, and scarcity without stopping the scene.</p>",
            "<p>Save exposition for the moment it changes a character decision. Until then, let small habits carry the weight of history.</p>",
        ].join(""),
        viewsCount: 248,
    },
    {
        title: "Why Plain Servers Age Well",
        slug: "why-plain-servers-age-well",
        authorKey: "writer2",
        status: BLOG_STATUS.PUBLISHED,
        tags: [
            "engineering",
            "architecture",
            "web",
        ],
        excerpt: "Lessons from keeping critical rendering paths on the server and avoiding unnecessary client state.",
        content: [
            "<p>Complexity hides inside convenience abstractions until an upgrade touches twelve packages at once. Plain server rendering keeps data flow visible from request to database query.</p>",
            "<h2>Keep Secrets Off the Client Bundle</h2>",
            "<p>Separating server environment modules from client-safe constants eliminates an entire class of accidental bundle leaks.</p>",
        ].join(""),
        viewsCount: 164,
    },
    {
        title: "Notes from an Editor Desk",
        slug: "notes-from-an-editor-desk",
        authorKey: "writer",
        status: BLOG_STATUS.PENDING,
        tags: [
            "editing",
            "process",
        ],
        excerpt: "Pending editorial submission waiting in the staff moderation queue.",
        content: [
            "<p>First drafts optimize for momentum; second drafts optimize for rhythm. Whenever a paragraph starts with three clauses before reaching a verb, split it in half.</p>",
            "<p>This draft is sitting in the pending queue so editors, moderators, and admins can test suggestions, revisions, approval, or rejection.</p>",
        ].join(""),
        viewsCount: 12,
    },
    {
        title: "When Writers Temporarily Moderate",
        slug: "when-writers-temporarily-moderate",
        authorKey: "tempmod",
        status: BLOG_STATUS.PENDING,
        tags: [
            "governance",
            "community",
        ],
        excerpt: "Pending submission authored by tempmod@storyblogs.dev to test self-moderation guards.",
        content: [
            "<p>Even when a creator holds an active temporary moderator grant, conflict-of-interest checks block them from approving, rejecting, or revising their own work.</p>",
            "<p>Log in as tempmod@storyblogs.dev and verify this article cannot be self-approved, while articles by other writers remain actionable.</p>",
        ].join(""),
        viewsCount: 4,
    },
    {
        title: "Drafting Dialogue Without Filler",
        slug: "drafting-dialogue-without-filler",
        authorKey: "writer",
        status: BLOG_STATUS.NEEDS_REVISION,
        revisionNote: "Great opening hook! Please expand section two with a concrete before/after rewrite example before resubmitting.",
        tags: [
            "dialogue",
            "writing",
        ],
        excerpt: "Returned article showing an editor revision request note in the author studio.",
        content: [
            "<p>People rarely answer direct questions directly. Subtext arrives when two characters pursue incompatible goals inside polite small talk.</p>",
            "<p>Expand this draft and resubmit it to watch the status move back to pending review.</p>",
        ].join(""),
        viewsCount: 19,
    },
    {
        title: "Unverified Shortcut Notes",
        slug: "unverified-shortcut-notes",
        authorKey: "writer",
        status: BLOG_STATUS.DRAFT,
        tags: [
            "draft",
            "notes",
        ],
        excerpt: "Private author draft invisible to readers and other writers.",
        content: [
            "<p>Private author work-in-progress notes. Readers should receive a 404 here, while the author and operations staff can preview it.</p>",
        ].join(""),
        viewsCount: 0,
    },
]

const SEED_STORIES = [
    {
        title: "Clockwork Harbor",
        slug: "clockwork-harbor",
        authorKey: "writer",
        status: STORY_STATUS.PUBLISHED,
        genres: [
            "Mystery",
            "Steampunk",
        ],
        synopsis: "A harbor archivist discovers shipping manifests from vessels that sank thirty years earlier—and each ship belongs to someone still sitting on the city council.",
        isFreePreview: true,
        isPlatformStory: false,
        isFeatured: true,
        discountPercent: PRICING_CONSTANTS.DEFAULT_BUNDLE_DISCOUNT_PERCENT,
        viewsCount: 512,
        chapters: [
            {
                chapterNumber: 1,
                title: "The Brass Manifest",
                isFree: true,
                price: 0,
                html: "<p>Salt crusted the brass hinges of Pier Nine before dawn. Nadia unlocked the customs vault and laid the damp ledger beneath her desk lamp.</p><p>On line fourteen, written in fresh cobalt ink, sat the name of a brigantine broken on the outer reef in 1894.</p>",
            },
            {
                chapterNumber: 2,
                title: "Lanterns Under Low Tide",
                isFree: false,
                price: 0.50,
                html: "<p>Low tide exposed iron moorings nobody recorded on the municipal survey. Two dockhands stood beside a handcart loaded with sealed timber crates.</p><p>Nadia extinguished her shuttered lantern and counted the footsteps descending toward the sluice gate.</p>",
            },
            {
                chapterNumber: 3,
                title: "The Watchmaker Receipt",
                isFree: false,
                price: 0.50,
                html: "<p>Behind the apothecary on Bell Alley, a brass gearmaker kept duplicate invoices for every shipwright in the ward.</p><p>Each invoice carried the councillor's private wax seal—minted six months after the storm.</p>",
            },
            {
                chapterNumber: 4,
                title: "Harbor Bell at Midnight",
                isFree: false,
                price: 0.50,
                html: "<p>When the fog bell tolled across the breakwater, the harbor master raised the chain barrier an hour early.</p><p>Out beyond the lighthouse beam, a dark hull glided into berth without showing a single navigation lamp.</p>",
            },
        ],
    },
    {
        title: "Midnight Station Letters",
        slug: "midnight-station-letters",
        authorKey: "writer",
        status: STORY_STATUS.PUBLISHED,
        genres: [
            "Literary",
            "Drama",
        ],
        synopsis: "Three chapters exchanged in an empty rail station lost-and-found booth over one snowy winter.",
        isFreePreview: true,
        isPlatformStory: false,
        isFeatured: false,
        discountPercent: PRICING_CONSTANTS.DEFAULT_BUNDLE_DISCOUNT_PERCENT,
        viewsCount: 290,
        chapters: [
            {
                chapterNumber: 1,
                title: "Platform Four Receipt",
                isFree: true,
                price: 0,
                html: "<p>The envelope had no stamp—only a luggage tag reading Platform Four, 11:40 PM, Tuesday.</p>",
            },
            {
                chapterNumber: 2,
                title: "Coffee in Enamel Cups",
                isFree: false,
                price: 0.50,
                html: "<p>Snow drifted under the awning while the last commuter train rattled past toward the viaduct.</p>",
            },
            {
                chapterNumber: 3,
                title: "The Last Departure Board",
                isFree: false,
                price: 0.50,
                html: "<p>At sunrise the station clock clicked forward, and the lost-and-found ledger finally closed.</p>",
            },
        ],
    },
    {
        title: "Echoes of Neon",
        slug: "echoes-of-neon",
        authorKey: "writer2",
        status: STORY_STATUS.PUBLISHED,
        genres: [
            "Sci-Fi",
            "Noir",
        ],
        synopsis: "An acoustic forensic technician traces a deleted broadcast hidden inside city subway chimes.",
        isFreePreview: false,
        isPlatformStory: false,
        isFeatured: false,
        discountPercent: 15,
        viewsCount: 340,
        chapters: [
            {
                chapterNumber: 1,
                title: "Dead Channel Harmonics",
                isFree: false,
                price: 0.65,
                html: "<p>Subway escalators hummed at sixty hertz, masking a three-second pulse spliced between station announcements.</p>",
            },
            {
                chapterNumber: 2,
                title: "Copper Relay Nine",
                isFree: false,
                price: 0.65,
                html: "<p>Beneath Sector Four sat an unmapped patch panel humming warmer than the surrounding concrete.</p>",
            },
            {
                chapterNumber: 3,
                title: "Glass Skyline",
                isFree: false,
                price: 0.65,
                html: "<p>By dawn the relay broadcast reached every transit speaker in the district before shutting itself down cleanly.</p>",
            },
        ],
    },
    {
        title: "The Obsidian Archive",
        slug: "the-obsidian-archive",
        authorKey: "curator",
        status: STORY_STATUS.PUBLISHED,
        genres: [
            "Fantasy",
            "Platform Original",
        ],
        synopsis: "A curated StoryBlogs Original: beneath the basalt library, index cards rewrite memories of every treaty signed in ink.",
        isFreePreview: true,
        isPlatformStory: true,
        isFeatured: true,
        discountPercent: PRICING_CONSTANTS.DEFAULT_BUNDLE_DISCOUNT_PERCENT,
        viewsCount: 685,
        chapters: [
            {
                chapterNumber: 1,
                title: "Drawer Zero",
                isFree: true,
                price: 0,
                html: "<p>Platform Original Preview: Drawer Zero held stone tablets thin as slate and warm to the touch whenever a diplomat entered the hall above.</p>",
            },
            {
                chapterNumber: 2,
                title: "Scribe of Ash",
                isFree: false,
                price: PRICING_CONSTANTS.DEFAULT_PLATFORM_CHAPTER_PRICE,
                html: "<p>Every erased clause left charcoal dust on the velvet blotter, legible only under amber glass.</p>",
            },
            {
                chapterNumber: 3,
                title: "Seal of Basalt",
                isFree: false,
                price: PRICING_CONSTANTS.DEFAULT_PLATFORM_CHAPTER_PRICE,
                html: "<p>When the final seal cracked, the vault returned every forgotten signature to daylight.</p>",
            },
        ],
    },
    {
        title: "Whispering Pines Escalation",
        slug: "whispering-pines-escalation",
        authorKey: "writer",
        status: STORY_STATUS.PUBLISHED,
        genres: [
            "Thriller",
        ],
        synopsis: "Escalated test story flagged by 5 unique reports so moderators can verify encrypted manuscript inspection on /admin/reports.",
        isFreePreview: false,
        isPlatformStory: false,
        isFeatured: false,
        discountPercent: 15,
        reportCount: 5,
        isFlaggedForReview: true,
        viewsCount: 44,
        chapters: [
            {
                chapterNumber: 1,
                title: "Timberline Cabin",
                isFree: false,
                price: 0.50,
                html: "<p>Encrypted moderation inspection sample chapter 1: only visible to author, paid buyers, or moderators after crossing the 5-report escalation threshold.</p>",
            },
            {
                chapterNumber: 2,
                title: "Signal in the Ridge",
                isFree: false,
                price: 0.50,
                html: "<p>Encrypted moderation inspection sample chapter 2: confirms AES-256-GCM decryption inside /admin/reports.</p>",
            },
        ],
    },
]

/**
 * clears all application collections when --reset is requested.
 */
async function resetAllCollections() {
    await Promise.all([
        Report.deleteMany({}),
        Purchase.deleteMany({}),
        Subscription.deleteMany({}),
        Coupon.deleteMany({}),
        Chapter.deleteMany({}),
        Story.deleteMany({}),
        Blog.deleteMany({}),
        PageMeta.deleteMany({}),
        User.deleteMany({}),
    ])
}

/**
 * upserts test users across all 8 roles, temporary roles, and banned state.
 *
 * @returns {Promise<Record<string, Object>>} map of seed user key -> saved mongoose document
 */
async function upsertSeedUsers() {
    const usersByKey = {}

    const userPayloads = await Promise.all(
        SEED_USERS.map(async (userSpec) => {
            const hashedPassword = await hashPassword(DEFAULT_TEST_PASSWORD)
            const nowMs = Date.now()

            const temporaryRoles = (userSpec.temporaryRoleGrants || []).map((grant) => ({
                code: toDbRoleCode(grant.roleKey),
                expiresAt: new Date(nowMs + grant.offsetDays * ONE_DAY_MS),
                reason: grant.reason,
                createdAt: new Date(nowMs),
            }))

            return {
                spec: userSpec,
                update: {
                    name: userSpec.name,
                    username: userSpec.username,
                    email: userSpec.email,
                    password: hashedPassword,
                    roles: toDbRoleCodes(userSpec.roleKeys),
                    temporaryRoles,
                    bio: userSpec.bio || "",
                    isEmailVerified: Boolean(userSpec.isEmailVerified),
                    warningsCount: userSpec.warningsCount || 0,
                    isBanned: Boolean(userSpec.isBanned),
                    banReason: userSpec.banReason || "",
                },
            }
        })
    )

    for (const entry of userPayloads) {
        const savedUser = await User.findOneAndUpdate(
            { email: entry.spec.email },
            { $set: entry.update },
            UPSERT_OPTIONS
        )

        usersByKey[entry.spec.key] = savedUser
    }

    return usersByKey
}

/**
 * upserts sample blogs spanning published, pending, revision, and draft states.
 *
 * @param {Record<string, Object>} usersByKey — seeded users indexed by key
 * @returns {Promise<Record<string, Object>>} map of slug -> saved blog document
 */
async function upsertSeedBlogs(usersByKey) {
    const blogsBySlug = {}

    for (const blogSpec of SEED_BLOGS) {
        const author = usersByKey[blogSpec.authorKey]
        const metrics = calculateReadingMetrics(blogSpec.content)

        const savedBlog = await Blog.findOneAndUpdate(
            { slug: blogSpec.slug },
            {
                $set: {
                    title: blogSpec.title,
                    slug: blogSpec.slug,
                    content: blogSpec.content,
                    excerpt: blogSpec.excerpt,
                    author: author._id,
                    status: blogSpec.status,
                    tags: blogSpec.tags,
                    readTimeMinutes: metrics.minutes,
                    revisionNote: blogSpec.revisionNote || "",
                    viewsCount: blogSpec.viewsCount || 0,
                    seo: {
                        metaTitle: blogSpec.title,
                        metaDescription: blogSpec.excerpt,
                        shareImage: "",
                    },
                },
            },
            UPSERT_OPTIONS
        )

        blogsBySlug[blogSpec.slug] = savedBlog
    }

    return blogsBySlug
}

/**
 * upserts serialized stories and encrypts each chapter with aes-256-gcm.
 *
 * @param {Record<string, Object>} usersByKey — seeded users indexed by key
 * @returns {Promise<Record<string, Object>>} map of slug -> saved story document
 */
async function upsertSeedStoriesAndChapters(usersByKey) {
    const storiesBySlug = {}

    for (const storySpec of SEED_STORIES) {
        const author = usersByKey[storySpec.authorKey]

        const savedStory = await Story.findOneAndUpdate(
            { slug: storySpec.slug },
            {
                $set: {
                    title: storySpec.title,
                    slug: storySpec.slug,
                    synopsis: storySpec.synopsis,
                    author: author._id,
                    status: storySpec.status,
                    genres: storySpec.genres,
                    isFreePreview: Boolean(storySpec.isFreePreview),
                    isPlatformStory: Boolean(storySpec.isPlatformStory),
                    isFeatured: Boolean(storySpec.isFeatured),
                    discountPercent: storySpec.discountPercent,
                    chaptersCount: storySpec.chapters.length,
                    reportCount: storySpec.reportCount || 0,
                    isFlaggedForReview: Boolean(storySpec.isFlaggedForReview),
                    viewsCount: storySpec.viewsCount || 0,
                    seo: {
                        metaTitle: storySpec.title,
                        metaDescription: storySpec.synopsis.slice(0, 160),
                        shareImage: "",
                    },
                },
            },
            UPSERT_OPTIONS
        )

        for (const chapterSpec of storySpec.chapters) {
            const encryptedPayload = encryptStoryContent(chapterSpec.html)
            const metrics = calculateReadingMetrics(chapterSpec.html)

            await Chapter.findOneAndUpdate(
                {
                    story: savedStory._id,
                    chapterNumber: chapterSpec.chapterNumber,
                },
                {
                    $set: {
                        story: savedStory._id,
                        chapterNumber: chapterSpec.chapterNumber,
                        title: chapterSpec.title,
                        content: encryptedPayload.cipherText,
                        iv: encryptedPayload.iv,
                        authTag: encryptedPayload.authTag,
                        wordCount: metrics.words,
                        readTimeMinutes: metrics.minutes,
                        isFree: Boolean(chapterSpec.isFree),
                        price: chapterSpec.price,
                        status: CHAPTER_STATUS.PUBLISHED,
                    },
                },
                UPSERT_OPTIONS
            )
        }

        storiesBySlug[storySpec.slug] = savedStory
    }

    return storiesBySlug
}

/**
 * upserts coupons, reader subscription, sample purchase, and moderation reports.
 *
 * @param {Record<string, Object>} usersByKey — seeded users indexed by key
 * @param {Record<string, Object>} storiesBySlug — seeded stories indexed by slug
 * @param {Record<string, Object>} blogsBySlug — seeded blogs indexed by slug
 */
async function upsertSeedMonetizationAndReports(usersByKey, storiesBySlug, blogsBySlug) {
    const reader = usersByKey.reader
    const writer = usersByKey.writer
    const writer2 = usersByKey.writer2
    const harborStory = storiesBySlug["clockwork-harbor"]
    const echoesStory = storiesBySlug["echoes-of-neon"]
    const escalatedStory = storiesBySlug["whispering-pines-escalation"]
    const serverBlog = blogsBySlug["why-plain-servers-age-well"]

    const couponSpecs = [
        {
            author: writer._id,
            story: harborStory._id,
            code: "HARBOR20",
            discountPercent: 20,
        },
        {
            author: writer2._id,
            story: echoesStory._id,
            code: "NEON15",
            discountPercent: 15,
        },
    ]

    for (const couponSpec of couponSpecs) {
        await Coupon.findOneAndUpdate(
            { story: couponSpec.story },
            {
                $set: {
                    author: couponSpec.author,
                    story: couponSpec.story,
                    code: couponSpec.code,
                    discountPercent: couponSpec.discountPercent,
                    isActive: true,
                    expiresAt: new Date(Date.now() + 30 * ONE_DAY_MS),
                },
            },
            UPSERT_OPTIONS
        )
    }

    const periodStart = new Date()
    const periodEnd = new Date(Date.now() + 30 * ONE_DAY_MS)
    const purchaseMonth = `${periodStart.getFullYear()}-${String(periodStart.getMonth() + 1).padStart(2, "0")}`

    /* reader has 1 active subscription slot used on clockwork harbor (chapters 1 and 2) */
    await Subscription.findOneAndUpdate(
        { user: reader._id },
        {
            $set: {
                user: reader._id,
                stripeSubscriptionId: "seed_sub_maya_active",
                stripeCustomerId: "seed_cus_maya_001",
                status: "active",
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
                slotsUsedThisPeriod: 1,
                slotEntries: [
                    {
                        story: harborStory._id,
                        unlockedAt: periodStart,
                        chaptersUnlocked: [1, 2],
                    },
                ],
                cancelAtPeriodEnd: false,
            },
        },
        UPSERT_OPTIONS
    )

    /* reader owns a full-story purchase for echoes of neon */
    await Purchase.findOneAndUpdate(
        { stripePaymentIntentId: "seed_pi_echoes_full_maya" },
        {
            $set: {
                user: reader._id,
                story: echoesStory._id,
                chapter: null,
                purchaseType: "story",
                amountPaid: 166,
                stripePaymentIntentId: "seed_pi_echoes_full_maya",
                stripeSessionId: "seed_cs_echoes_full_maya",
                status: "fulfilled",
                purchaseMonth,
            },
        },
        UPSERT_OPTIONS
    )

    /* 5 unique escalated reports unlock encrypted story review in /admin/reports */
    const escalatedReporterKeys = [
        "reader",
        "reader2",
        "editor",
        "support",
        "finance",
    ]

    for (const reporterKey of escalatedReporterKeys) {
        const reporter = usersByKey[reporterKey]
        await Report.findOneAndUpdate(
            {
                targetType: "story",
                targetId: escalatedStory._id,
                reporter: reporter._id,
            },
            {
                $set: {
                    targetType: "story",
                    targetModel: "Story",
                    targetId: escalatedStory._id,
                    reporter: reporter._id,
                    reason: "plagiarism",
                    evidence: `Seeded moderation escalation report submitted by ${reporter.name} to verify 5-report threshold unlocking.`,
                    status: "flagged",
                },
            },
            UPSERT_OPTIONS
        )
    }

    /* 1 pending blog report (below threshold) */
    await Report.findOneAndUpdate(
        {
            targetType: "blog",
            targetId: serverBlog._id,
            reporter: usersByKey.reader2._id,
        },
        {
            $set: {
                targetType: "blog",
                targetModel: "Blog",
                targetId: serverBlog._id,
                reporter: usersByKey.reader2._id,
                reason: "other",
                evidence: "Sample unescalated pending report to test editorial report review UI.",
                status: "pending",
            },
        },
        UPSERT_OPTIONS
    )
}

/**
 * upserts initial platform page seo records so /admin/seo starts populated.
 *
 * @param {Record<string, Object>} usersByKey — seeded users indexed by key
 */
async function upsertSeedPageMeta(usersByKey) {
    const adminUser = usersByKey.admin

    for (const pageDef of PLATFORM_SEO_PAGES) {
        await PageMeta.findOneAndUpdate(
            { routePath: pageDef.routePath },
            {
                $set: {
                    routePath: pageDef.routePath,
                    title: pageDef.defaultTitle,
                    description: pageDef.defaultDescription,
                    noIndex: Boolean(pageDef.defaultNoIndex),
                    updatedBy: adminUser._id,
                },
            },
            UPSERT_OPTIONS
        )
    }
}

/**
 * prints the seeded onboarding accounts and quick test routes to stdout.
 */
function printSeedSummary() {
    console.log("\nstoryblogs seed completed successfully.")
    console.log(`shared password for all test accounts: ${DEFAULT_TEST_PASSWORD}\n`)

    const rows = SEED_USERS.map((userSpec) => {
        const tempSummary = (userSpec.temporaryRoleGrants || [])
            .map((grant) => `${grant.roleKey}(${grant.offsetDays > 0 ? `+${grant.offsetDays}d` : "expired"})`)
            .join(", ")

        return {
            email: userSpec.email,
            roles: userSpec.roleKeys.join(", "),
            extras: userSpec.isBanned ? "BANNED" : tempSummary || "-",
        }
    })

    console.table(rows)
    console.log("coupon codes: HARBOR20 (clockwork-harbor), NEON15 (echoes-of-neon)")
    console.log("open http://localhost:3000 for the onboarding & test navigation hub.\n")
}

/**
 * main cli entrypoint.
 */
async function main() {
    const shouldReset = process.argv.includes("--reset")
    const hasForceFlag = process.argv.includes("--force")

    if (isProductionEnv() && !hasForceFlag) {
        console.error("refusing to seed in production without --force flag.")
        process.exit(1)
    }

    await connectToDatabase()

    if (shouldReset) {
        console.log("wiping existing collections (--reset)...")
        await resetAllCollections()
    }

    const usersByKey = await upsertSeedUsers()
    const blogsBySlug = await upsertSeedBlogs(usersByKey)
    const storiesBySlug = await upsertSeedStoriesAndChapters(usersByKey)
    await upsertSeedMonetizationAndReports(usersByKey, storiesBySlug, blogsBySlug)
    await upsertSeedPageMeta(usersByKey)

    printSeedSummary()
    await mongoose.disconnect()
}

main().catch(async (error) => {
    console.error("seed failed:", error)
    await mongoose.disconnect().catch(() => {})
    process.exit(1)
})
