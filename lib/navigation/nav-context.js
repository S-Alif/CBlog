/**
 * server navigation context loader — lib/navigation/nav-context.js
 *
 * resolves shared discovery, creator studio, operations staff, and user account
 * navigation items per request using react cache and centralized rbac permissions.
 */

import "server-only"
import { cache } from "react"
import { getSession } from "@/lib/auth/session"
import { getCurrentUser } from "@/lib/auth/permissions"
import { serializeUserRoles } from "@/lib/auth/role-mapper"
import {
    PERMISSIONS,
    ROLE_BADGE_STYLES,
    ROLE_LABELS,
    hasPermission,
    isStaffRoles,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { getUnreadNotificationCount } from "@/lib/notification/service"

export const DISCOVER_NAV_ITEMS = [
    {
        id: "home",
        href: ROUTES.HOME,
        label: "Home",
        dockLabel: "Home",
        icon: "home",
        matchExact: true,
    },
    {
        id: "stories",
        href: ROUTES.STORIES,
        label: "Serialized Stories",
        dockLabel: "Stories",
        icon: "book",
        matchPrefix: "/story",
    },
    {
        id: "blogs",
        href: ROUTES.BLOGS,
        label: "Free Blogs",
        dockLabel: "Blogs",
        icon: "newspaper",
        matchPrefix: "/blog",
    },
    {
        id: "subscribe",
        href: ROUTES.SUBSCRIBE,
        label: "Monthly Pass",
        dockLabel: "Pass",
        icon: "sparkles",
        badge: "$3.99",
        matchPrefix: "/subscribe",
    },
]

/**
 * builds discovery navigation items including personalized feed for authorized members.
 *
 * @param {string[]} roles — active logical role keys
 * @returns {Array<Object>} ordered discovery links
 */
function buildDiscoverNavItems(roles) {
    if (!hasPermission(roles, PERMISSIONS.FOLLOW_WRITER)) {
        return DISCOVER_NAV_ITEMS
    }

    return [
        DISCOVER_NAV_ITEMS[0],
        {
            id: "following",
            href: ROUTES.FOLLOWING,
            label: "Following Feed",
            dockLabel: "Following",
            icon: "following",
            matchPrefix: "/following",
        },
        ...DISCOVER_NAV_ITEMS.slice(1),
    ]
}

/**
 * builds creator studio links permitted for the active role list.
 *
 * @param {string[]} roles — active logical role keys
 * @returns {Array<Object>} permitted studio navigation links
 */
function buildStudioNavItems(roles) {
    const items = []

    if (hasPermission(roles, PERMISSIONS.VIEW_OWN_ANALYTICS)) {
        items.push({
            id: "writer-dashboard",
            href: ROUTES.WRITER_DASHBOARD,
            label: "Writer Dashboard",
            dockLabel: "Dashboard",
            icon: "chart",
            matchExact: true,
        })
    }

    if (hasPermission(roles, PERMISSIONS.WRITE_STORY)) {
        items.push({
            id: "my-stories",
            href: ROUTES.MY_STORIES,
            label: "My Stories",
            dockLabel: "Stories",
            icon: "layers",
            matchExact: true,
        })
        items.push({
            id: "new-story",
            href: ROUTES.WRITE_STORY,
            label: "New Story",
            dockLabel: "New Story",
            icon: "plus-book",
            matchExact: true,
        })
    }

    if (hasPermission(roles, PERMISSIONS.WRITE_BLOG)) {
        items.push({
            id: "my-blogs",
            href: ROUTES.MY_BLOGS,
            label: "My Articles",
            dockLabel: "Articles",
            icon: "file-text",
            matchExact: true,
        })
        items.push({
            id: "write-blog",
            href: ROUTES.WRITE_BLOG,
            label: "Write Article",
            dockLabel: "Write",
            icon: "pen",
            matchExact: true,
        })
    }

    return items
}

/**
 * builds operations staff hub links permitted for the active role list.
 *
 * @param {string[]} roles — active logical role keys
 * @returns {Array<Object>} permitted operations navigation links
 */
function buildOperationsNavItems(roles) {
    if (!isStaffRoles(roles)) {
        return []
    }

    const items = [
        {
            id: "admin-overview",
            href: ROUTES.ADMIN_ROOT,
            label: "Operations Overview",
            dockLabel: "Overview",
            icon: "layout",
            matchExact: true,
        },
    ]

    if (
        hasPermission(roles, PERMISSIONS.MANAGE_USERS)
        || hasPermission(roles, PERMISSIONS.ASSIGN_ROLES)
        || hasPermission(roles, PERMISSIONS.VIEW_USER_ACCOUNT)
        || hasPermission(roles, PERMISSIONS.BAN_USER)
        || hasPermission(roles, PERMISSIONS.WARN_USER)
        || hasPermission(roles, PERMISSIONS.HANDLE_BAN_APPEALS)
    ) {
        items.push({
            id: "admin-users",
            href: ROUTES.ADMIN_USERS,
            label: "Users & Roles",
            dockLabel: "Users",
            icon: "users",
            matchPrefix: "/admin/users",
        })
    }

    if (hasPermission(roles, PERMISSIONS.VIEW_PLATFORM_REVENUE)) {
        items.push({
            id: "admin-finance",
            href: ROUTES.ADMIN_FINANCE,
            label: "Finance & Revenue",
            dockLabel: "Finance",
            icon: "wallet",
            matchPrefix: "/admin/finance",
        })
    }

    if (
        hasPermission(roles, PERMISSIONS.SUGGEST_BLOG_EDIT)
        || hasPermission(roles, PERMISSIONS.MODERATE_BLOG_QUEUE)
    ) {
        items.push({
            id: "admin-moderation",
            href: ROUTES.ADMIN_MODERATION,
            label: "Moderation Queue",
            dockLabel: "Moderate",
            icon: "shield",
            matchPrefix: "/admin/moderation",
        })
    }

    if (hasPermission(roles, PERMISSIONS.REVIEW_REPORTED_CONTENT)) {
        items.push({
            id: "admin-reports",
            href: ROUTES.ADMIN_REPORTS,
            label: "Report Queue",
            dockLabel: "Reports",
            icon: "flag",
            matchPrefix: "/admin/reports",
        })
    }

    if (hasPermission(roles, PERMISSIONS.MODERATE_COMMENTS)) {
        items.push({
            id: "admin-comments",
            href: ROUTES.ADMIN_COMMENTS,
            label: "Comment Moderation",
            dockLabel: "Comments",
            icon: "message",
            matchPrefix: "/admin/comments",
        })
    }

    if (
        hasPermission(roles, PERMISSIONS.PUBLISH_PLATFORM_STORY)
        || hasPermission(roles, PERMISSIONS.FEATURE_STORY)
    ) {
        items.push({
            id: "admin-stories",
            href: ROUTES.ADMIN_STORIES,
            label: "Platform & Picks",
            dockLabel: "Picks",
            icon: "star",
            matchPrefix: "/admin/stories",
        })
    }

    if (hasPermission(roles, PERMISSIONS.MANAGE_PLATFORM_SEO)) {
        items.push({
            id: "admin-seo",
            href: ROUTES.ADMIN_SEO,
            label: "SEO & OpenGraph",
            dockLabel: "SEO",
            icon: "globe",
            matchPrefix: "/admin/seo",
        })
    }

    return items
}

/**
 * resolves complete navigation metadata once per request using react cache.
 * safely degrades to guest discovery links when unauthenticated or unreachable.
 *
 * @returns {Promise<Object>} serialized navigation payload for shell and top bar
 */
export const getNavigationContext = cache(async () => {
    try {
        const session = await getSession()

        if (!session?.userId) {
            return {
                isAuthenticated: false,
                user: null,
                discoverLinks: DISCOVER_NAV_ITEMS,
                studioLinks: [],
                operationsLinks: [],
                unreadNotificationsCount: 0,
            }
        }

        const currentUser = await getCurrentUser()

        if (!currentUser || currentUser.isBanned) {
            return {
                isAuthenticated: false,
                user: null,
                discoverLinks: DISCOVER_NAV_ITEMS,
                studioLinks: [],
                operationsLinks: [],
                unreadNotificationsCount: 0,
            }
        }

        const { roles: liveRoles, primaryRole } = serializeUserRoles(currentUser)
        const profileHandle = currentUser.username || currentUser._id.toString()

        let unreadNotificationsCount = 0
        try {
            unreadNotificationsCount = await getUnreadNotificationCount(currentUser._id.toString())
        } catch {
            unreadNotificationsCount = 0
        }

        const discoverLinks = [
            ...buildDiscoverNavItems(liveRoles),
            {
                id: "notifications",
                href: ROUTES.NOTIFICATIONS,
                label: "Notifications",
                dockLabel: "Alerts",
                icon: "bell",
                matchPrefix: "/notifications",
            },
        ]

        return {
            isAuthenticated: true,
            user: {
                id: currentUser._id.toString(),
                name: currentUser.name,
                username: currentUser.username || "",
                avatar: currentUser.avatar || "",
                profileHref: `/profile/${profileHandle}`,
                primaryRole,
                primaryRoleLabel: ROLE_LABELS[primaryRole] || primaryRole,
                primaryRoleBadgeClass: ROLE_BADGE_STYLES[primaryRole] || ROLE_BADGE_STYLES.reader,
            },
            discoverLinks,
            studioLinks: buildStudioNavItems(liveRoles),
            operationsLinks: buildOperationsNavItems(liveRoles),
            unreadNotificationsCount,
        }
    } catch {
        return {
            isAuthenticated: false,
            user: null,
            discoverLinks: DISCOVER_NAV_ITEMS,
            studioLinks: [],
            operationsLinks: [],
            unreadNotificationsCount: 0,
        }
    }
})
