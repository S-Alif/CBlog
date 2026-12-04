/**
 * role & permission constants — lib/constants/roles.js
 *
 * client-safe logical role keys, role groups, ui display labels,
 * and granular permission mappings across all operations teams.
 * never stores database/env role codes here — those stay in server-env.js.
 */

/**
 * logical role identifiers used inside sessions, permissions, and ui logic
 */
export const ROLES = {
    READER: "reader",
    WRITER: "writer",
    EDITOR: "editor",
    MODERATOR: "moderator",
    SUPPORT: "support",
    FINANCE: "finance",
    CURATOR: "curator",
    ADMIN: "admin",
}

/**
 * roles allowed during public self-registration
 */
export const PUBLIC_SIGNUP_ROLES = [
    ROLES.READER,
    ROLES.WRITER,
]

/**
 * internal operations and governance roles granted staff portal access
 */
export const STAFF_ROLES = [
    ROLES.EDITOR,
    ROLES.MODERATOR,
    ROLES.SUPPORT,
    ROLES.FINANCE,
    ROLES.CURATOR,
    ROLES.ADMIN,
]

/**
 * roles permitted to access authoring workspaces (/write)
 */
export const AUTHOR_ROLES = [
    ROLES.WRITER,
    ROLES.CURATOR,
    ROLES.ADMIN,
]

/**
 * display labels for ui badges and role selectors
 */
export const ROLE_LABELS = {
    [ROLES.READER]: "Reader",
    [ROLES.WRITER]: "Writer",
    [ROLES.EDITOR]: "Editor",
    [ROLES.MODERATOR]: "Moderator",
    [ROLES.SUPPORT]: "Support Specialist",
    [ROLES.FINANCE]: "Finance Manager",
    [ROLES.CURATOR]: "Content Curator",
    [ROLES.ADMIN]: "Administrator",
}

/**
 * badge styling classes per logical role
 */
export const ROLE_BADGE_STYLES = {
    [ROLES.ADMIN]: "bg-destructive/10 text-destructive border-destructive/25",
    [ROLES.MODERATOR]: "bg-warning/10 text-warning border-warning/25",
    [ROLES.FINANCE]: "bg-success/10 text-success border-success/25",
    [ROLES.CURATOR]: "bg-brass-surface text-brass border-brass/30",
    [ROLES.SUPPORT]: "bg-accent/10 text-accent border-accent/25",
    [ROLES.EDITOR]: "bg-accent/10 text-accent border-accent/25",
    [ROLES.WRITER]: "bg-surface-elevated text-foreground-secondary border-border",
    [ROLES.READER]: "bg-background text-muted border-border",
}

/* priority order for picking a primary display role when a user holds multiple roles */
const ROLE_PRIORITY = [
    ROLES.ADMIN,
    ROLES.MODERATOR,
    ROLES.FINANCE,
    ROLES.CURATOR,
    ROLES.SUPPORT,
    ROLES.EDITOR,
    ROLES.WRITER,
    ROLES.READER,
]

/**
 * granular permission catalog covering mvp and phase 2 operations
 */
export const PERMISSIONS = {
    /* reading and community engagement */
    READ_BLOG: "read:blog",
    READ_STORY_PREVIEW: "read:story_preview",
    PURCHASE_STORY: "purchase:story",
    SUBSCRIBE_PLATFORM: "subscribe:platform",
    CREATE_COMMENT: "comment:create",
    CREATE_REPORT: "report:create",
    TIP_WRITER: "tip:writer",
    FOLLOW_WRITER: "follow:writer",
    MANAGE_BOOKMARKS: "bookmark:manage",

    /* creator studio capabilities */
    WRITE_BLOG: "write:blog",
    WRITE_STORY: "write:story",
    SET_STORY_PRICING: "pricing:story",
    CREATE_COUPON: "coupon:create",
    MANAGE_OWN_SEO: "seo:own_content",
    VIEW_OWN_ANALYTICS: "analytics:own",
    VIEW_OWN_EARNINGS: "earnings:own",

    /* editorial quality team */
    SUGGEST_BLOG_EDIT: "blog:suggest_edit",
    REVIEW_REPORTED_CONTENT: "report:review",

    /* trust & safety moderation team */
    MODERATE_BLOG_QUEUE: "blog:moderate",
    MODERATE_COMMENTS: "comment:moderate",
    RESOLVE_REPORT: "report:resolve",
    REMOVE_CONTENT: "content:remove",
    WARN_USER: "user:warn",
    BAN_USER: "user:ban",

    /* customer & authentication support team */
    VIEW_USER_ACCOUNT: "support:view_user",
    ASSIST_USER_AUTH: "support:auth_help",
    VIEW_USER_BILLING_STATUS: "support:view_billing",
    HANDLE_BAN_APPEALS: "support:ban_appeal",

    /* financial operations team */
    VIEW_PLATFORM_REVENUE: "finance:view_revenue",
    VIEW_WRITER_PAYOUTS: "finance:view_payouts",
    MANAGE_PAYOUT_HOLDS: "finance:payout_hold",
    ISSUE_REFUND: "finance:refund",
    AUDIT_BILLING: "finance:audit_billing",

    /* platform curation & seo team */
    PUBLISH_PLATFORM_STORY: "story:publish_platform",
    FEATURE_STORY: "story:feature",
    MANAGE_PLATFORM_SEO: "seo:platform",
    MANAGE_HOMEPAGE_SPOTLIGHT: "discovery:spotlight",

    /* administrator governance */
    MANAGE_PLATFORM_SETTINGS: "platform:settings",
    MANAGE_USERS: "user:manage",
    ASSIGN_ROLES: "role:assign",
    CONFIGURE_PAYMENTS: "payment:configure",
    VIEW_AUDIT_LOGS: "audit:view",
}

const READER_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.PURCHASE_STORY,
    PERMISSIONS.SUBSCRIBE_PLATFORM,
    PERMISSIONS.CREATE_COMMENT,
    PERMISSIONS.CREATE_REPORT,
    PERMISSIONS.TIP_WRITER,
    PERMISSIONS.FOLLOW_WRITER,
    PERMISSIONS.MANAGE_BOOKMARKS,
]

const WRITER_PERMISSIONS = [
    ...READER_PERMISSIONS,
    PERMISSIONS.WRITE_BLOG,
    PERMISSIONS.WRITE_STORY,
    PERMISSIONS.SET_STORY_PRICING,
    PERMISSIONS.CREATE_COUPON,
    PERMISSIONS.MANAGE_OWN_SEO,
    PERMISSIONS.VIEW_OWN_ANALYTICS,
    PERMISSIONS.VIEW_OWN_EARNINGS,
]

const EDITOR_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.SUGGEST_BLOG_EDIT,
    PERMISSIONS.REVIEW_REPORTED_CONTENT,
]

const MODERATOR_PERMISSIONS = [
    ...EDITOR_PERMISSIONS,
    PERMISSIONS.MODERATE_BLOG_QUEUE,
    PERMISSIONS.MODERATE_COMMENTS,
    PERMISSIONS.RESOLVE_REPORT,
    PERMISSIONS.REMOVE_CONTENT,
    PERMISSIONS.WARN_USER,
    PERMISSIONS.BAN_USER,
]

const SUPPORT_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.VIEW_USER_ACCOUNT,
    PERMISSIONS.ASSIST_USER_AUTH,
    PERMISSIONS.VIEW_USER_BILLING_STATUS,
    PERMISSIONS.HANDLE_BAN_APPEALS,
]

const FINANCE_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.VIEW_PLATFORM_REVENUE,
    PERMISSIONS.VIEW_WRITER_PAYOUTS,
    PERMISSIONS.MANAGE_PAYOUT_HOLDS,
    PERMISSIONS.ISSUE_REFUND,
    PERMISSIONS.AUDIT_BILLING,
]

const CURATOR_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.WRITE_STORY,
    PERMISSIONS.SET_STORY_PRICING,
    PERMISSIONS.PUBLISH_PLATFORM_STORY,
    PERMISSIONS.FEATURE_STORY,
    PERMISSIONS.MANAGE_PLATFORM_SEO,
    PERMISSIONS.MANAGE_HOMEPAGE_SPOTLIGHT,
]

/**
 * role-to-permissions lookup table
 */
export const ROLE_PERMISSIONS = {
    [ROLES.READER]: READER_PERMISSIONS,
    [ROLES.WRITER]: WRITER_PERMISSIONS,
    [ROLES.EDITOR]: EDITOR_PERMISSIONS,
    [ROLES.MODERATOR]: MODERATOR_PERMISSIONS,
    [ROLES.SUPPORT]: SUPPORT_PERMISSIONS,
    [ROLES.FINANCE]: FINANCE_PERMISSIONS,
    [ROLES.CURATOR]: CURATOR_PERMISSIONS,
    [ROLES.ADMIN]: Object.values(PERMISSIONS),
}

/**
 * normalizes a single role string or array of roles into an array.
 *
 * @param {string|string[]|null|undefined} userRoles — role key or array of role keys
 * @returns {string[]} normalized array of logical role keys
 */
export function normalizeRoles(userRoles) {
    if (Array.isArray(userRoles)) {
        return userRoles.filter(Boolean)
    }

    if (typeof userRoles === "string" && userRoles.trim()) {
        return [userRoles.trim()]
    }

    return []
}

/**
 * returns the highest-priority logical role key for ui display badges.
 *
 * @param {string|string[]|null|undefined} userRoles — user's active role keys
 * @returns {string} primary logical role key
 */
export function getPrimaryRole(userRoles) {
    const rolesList = normalizeRoles(userRoles)

    for (const candidate of ROLE_PRIORITY) {
        if (rolesList.includes(candidate)) {
            return candidate
        }
    }

    return ROLES.READER
}

/**
 * computes the deduplicated permission set granted by a user's roles.
 *
 * @param {string|string[]|null|undefined} userRoles — active user role keys
 * @returns {string[]} list of unique permission identifiers
 */
export function getUserPermissions(userRoles) {
    const rolesList = normalizeRoles(userRoles)
    const permissionSet = new Set()

    for (const roleKey of rolesList) {
        const mapped = ROLE_PERMISSIONS[roleKey] || []
        for (const permission of mapped) {
            permissionSet.add(permission)
        }
    }

    return Array.from(permissionSet)
}

/**
 * checks if any of the user's active roles contains a specific permission.
 *
 * @param {string|string[]|null|undefined} userRoles — active user role keys
 * @param {string} permission — target permission key
 * @returns {boolean} true if permission is granted
 */
export function hasPermission(userRoles, permission) {
    const rolesList = normalizeRoles(userRoles)

    if (rolesList.length === 0) {
        return false
    }

    if (rolesList.includes(ROLES.ADMIN)) {
        return true
    }

    return rolesList.some((roleKey) => {
        const granted = ROLE_PERMISSIONS[roleKey] || []
        return granted.includes(permission)
    })
}

/**
 * checks if the user holds at least one of the specified roles.
 * admins automatically pass role checks.
 *
 * @param {string|string[]|null|undefined} userRoles — active user role keys
 * @param {string|string[]} allowedRoles — permissible role keys
 * @returns {boolean} true if user holds an allowed role
 */
export function hasAnyRole(userRoles, allowedRoles) {
    const rolesList = normalizeRoles(userRoles)
    const targetRoles = normalizeRoles(allowedRoles)

    if (rolesList.length === 0) {
        return false
    }

    if (rolesList.includes(ROLES.ADMIN)) {
        return true
    }

    return targetRoles.some((allowedRole) => rolesList.includes(allowedRole))
}

/**
 * checks whether a user's roles include any staff/operations role.
 *
 * @param {string|string[]|null|undefined} userRoles — active user role keys
 * @returns {boolean} true if user belongs to any operations team
 */
export function isStaffRoles(userRoles) {
    const rolesList = normalizeRoles(userRoles)
    return rolesList.some((roleKey) => STAFF_ROLES.includes(roleKey))
}
