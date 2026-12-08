/**
 * notification constants — lib/constants/notifications.js
 *
 * client-safe notification type enums, category mappings, query defaults,
 * and ui display labels shared across service, api routes, and components.
 */

/**
 * supported in-app notification event types
 */
export const NOTIFICATION_TYPES = {
    CHAPTER_PUBLISHED: "chapter_published",
    BLOG_APPROVED: "blog_approved",
    BLOG_REJECTED: "blog_rejected",
    BLOG_REVISION_REQUESTED: "blog_revision_requested",
    REPORT_ESCALATED: "report_escalated",
    REPORT_RESOLVED: "report_resolved",
}

/**
 * high-level notification inbox categories for filtering
 */
export const NOTIFICATION_CATEGORIES = {
    STORY: "story",
    MODERATION: "moderation",
    REPORT: "report",
}

/**
 * referenced domain entity types attached to notification records
 */
export const NOTIFICATION_TARGET_TYPES = {
    STORY: "story",
    CHAPTER: "chapter",
    BLOG: "blog",
    REPORT: "report",
}

/**
 * pagination, batching, and copy-truncation defaults
 */
export const NOTIFICATION_QUERY_DEFAULTS = {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 50,
    MAX_RECIPIENTS_BATCH: 1000,
    MAX_NOTE_PREVIEW_LENGTH: 240,
}

/**
 * human-readable labels for notification types
 */
export const NOTIFICATION_TYPE_LABELS = {
    [NOTIFICATION_TYPES.CHAPTER_PUBLISHED]: "New Chapter",
    [NOTIFICATION_TYPES.BLOG_APPROVED]: "Blog Approved",
    [NOTIFICATION_TYPES.BLOG_REJECTED]: "Blog Rejected",
    [NOTIFICATION_TYPES.BLOG_REVISION_REQUESTED]: "Revision Requested",
    [NOTIFICATION_TYPES.REPORT_ESCALATED]: "Report Escalated",
    [NOTIFICATION_TYPES.REPORT_RESOLVED]: "Report Resolved",
}

/**
 * human-readable labels for notification categories
 */
export const NOTIFICATION_CATEGORY_LABELS = {
    [NOTIFICATION_CATEGORIES.STORY]: "Story",
    [NOTIFICATION_CATEGORIES.MODERATION]: "Moderation",
    [NOTIFICATION_CATEGORIES.REPORT]: "Report",
}

/**
 * filter tab definitions for the notifications inbox ui
 */
export const NOTIFICATION_FILTER_TABS = [
    {
        id: "all",
        label: "All",
        filter: "all",
        category: "all",
    },
    {
        id: "unread",
        label: "Unread",
        filter: "unread",
        category: "all",
    },
    {
        id: "story",
        label: "Stories",
        filter: "all",
        category: NOTIFICATION_CATEGORIES.STORY,
    },
    {
        id: "moderation",
        label: "Moderation",
        filter: "all",
        category: NOTIFICATION_CATEGORIES.MODERATION,
    },
    {
        id: "report",
        label: "Reports",
        filter: "all",
        category: NOTIFICATION_CATEGORIES.REPORT,
    },
]
