/**
 * seo & opengraph constants — lib/constants/seo.js
 *
 * centralizes platform-level default metadata, cache tags,
 * and editable static/platform route definitions for the seo console.
 */

import { ROUTES } from "@/lib/constants/routes"

/**
 * next.js cache tags invalidated when seo settings or public content update
 */
export const SEO_CACHE_TAGS = {
    PAGE_SEO: "page-seo",
    SITEMAP: "sitemap",
}

/**
 * platform-wide metadata defaults
 */
export const SEO_DEFAULTS = {
    SITE_NAME: "StoryBlogs",
    TITLE_TEMPLATE: "%s | StoryBlogs",
    DEFAULT_TITLE: "StoryBlogs — Read and Write Stories & Blogs",
    DEFAULT_DESCRIPTION: "A platform for bloggers and storytellers. Write blogs for free, publish serialized stories, and discover great content.",
    DEFAULT_OG_TYPE: "website",
    TWITTER_CARD: "summary_large_image",
    TITLE_MAX_CHARS: 100,
    DESCRIPTION_MAX_CHARS: 200,
}

/**
 * platform routes configurable through /admin/seo
 */
export const PLATFORM_SEO_PAGES = [
    {
        routePath: ROUTES.HOME,
        label: "Homepage",
        descriptionText: "Primary discovery landing page metadata and default platform share card.",
        defaultTitle: "StoryBlogs — Read and Write Stories & Blogs",
        defaultDescription: "A platform for bloggers and storytellers. Write blogs for free, publish serialized stories, and discover great content.",
        defaultNoIndex: false,
    },
    {
        routePath: ROUTES.STORIES,
        label: "Stories Catalog",
        descriptionText: "Public serialized fiction directory with genre, spotlight, and search filters.",
        defaultTitle: "Browse Serialized Stories",
        defaultDescription: "Explore serialized fiction, Platform Originals, featured picks, and free first-chapter previews on StoryBlogs.",
        defaultNoIndex: false,
    },
    {
        routePath: ROUTES.BLOGS,
        label: "Free Blogs & Essays",
        descriptionText: "Public free-to-read articles directory organized by topic tags and search.",
        defaultTitle: "Browse Blogs & Essays",
        defaultDescription: "Read free community essays, craft guides, and technical deep dives on StoryBlogs.",
        defaultNoIndex: false,
    },
    {
        routePath: ROUTES.SUBSCRIBE,
        label: "Monthly Subscription",
        descriptionText: "Membership landing page advertising the $3.99/month reading pass.",
        defaultTitle: "Monthly Reading Pass ($3.99/mo)",
        defaultDescription: "Unlock 3 stories every month for just $3.99 on StoryBlogs. Short stories unlock in full; cancel anytime.",
        defaultNoIndex: false,
    },
    {
        routePath: ROUTES.LOGIN,
        label: "Sign In",
        descriptionText: "Authentication page metadata for returning readers and writers.",
        defaultTitle: "Sign In",
        defaultDescription: "Sign in to your StoryBlogs account to read stories, publish articles, and manage your library.",
        defaultNoIndex: true,
    },
    {
        routePath: ROUTES.SIGNUP,
        label: "Create Account",
        descriptionText: "Registration page metadata for new readers and writers.",
        defaultTitle: "Create Account",
        defaultDescription: "Join StoryBlogs to write free blogs, publish encrypted serialized fiction, and earn from readers.",
        defaultNoIndex: false,
    },
    {
        routePath: ROUTES.FORGOT_PASSWORD,
        label: "Forgot Password",
        descriptionText: "Password reset request page metadata.",
        defaultTitle: "Forgot Password",
        defaultDescription: "Reset your StoryBlogs account password securely via email verification.",
        defaultNoIndex: true,
    },
]

export const MANAGED_SEO_ROUTES = PLATFORM_SEO_PAGES.map((page) => page.routePath)

/**
 * looks up the default seo definition for a managed platform route.
 *
 * @param {string} routePath — route path string (e.g. "/", "/subscribe")
 * @returns {Object|null} matching default config or null
 */
export function getDefaultPageSeo(routePath) {
    return PLATFORM_SEO_PAGES.find((page) => page.routePath === routePath) || null
}
