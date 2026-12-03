/**
 * content & upload constants — lib/constants/content.js
 *
 * shared status enums, reading calculation parameters, and avatar upload limits.
 */

/**
 * blog moderation lifecycle statuses
 */
export const BLOG_STATUS = {
    DRAFT: "draft",
    PENDING: "pending",
    APPROVED: "approved",
    PUBLISHED: "published",
    NEEDS_REVISION: "needs_revision",
    REJECTED: "rejected",
    REMOVED: "removed",
}

export const BLOG_STATUS_LIST = Object.values(BLOG_STATUS)

/**
 * serialized story statuses
 */
export const STORY_STATUS = {
    DRAFT: "draft",
    PUBLISHED: "published",
    ARCHIVED: "archived",
    REMOVED: "removed",
}

export const STORY_STATUS_LIST = Object.values(STORY_STATUS)

/**
 * chapter publication statuses
 */
export const CHAPTER_STATUS = {
    DRAFT: "draft",
    PUBLISHED: "published",
}

export const CHAPTER_STATUS_LIST = Object.values(CHAPTER_STATUS)

const SHARED_IMAGE_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
]

const SHARED_IMAGE_EXTENSION_MAP = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}

const DEFAULT_MAX_IMAGE_BYTES = 2 * 1024 * 1024

/**
 * avatar file upload constraints
 */
export const AVATAR_UPLOAD = {
    ALLOWED_MIME_TYPES: SHARED_IMAGE_MIME_TYPES,
    EXTENSION_MAP: SHARED_IMAGE_EXTENSION_MAP,
    MAX_FILE_SIZE_BYTES: DEFAULT_MAX_IMAGE_BYTES,
}

/**
 * platform opengraph image upload constraints for admin/curator seo console
 */
export const SEO_IMAGE_UPLOAD = {
    ALLOWED_MIME_TYPES: SHARED_IMAGE_MIME_TYPES,
    EXTENSION_MAP: SHARED_IMAGE_EXTENSION_MAP,
    MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024,
}

/**
 * average reading speed used for estimating article/chapter read times
 */
export const WORDS_PER_MINUTE = 200

/**
 * homepage and catalog discovery pagination/section limits
 */
export const DISCOVERY_CONSTANTS = {
    HOME_SPOTLIGHT_LIMIT: 4,
    HOME_FEED_LIMIT: 6,
    BROWSE_PAGE_SIZE: 12,
    TAXONOMY_LIMIT: 16,
}
