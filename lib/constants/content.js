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

/**
 * avatar file upload constraints
 */
export const AVATAR_UPLOAD = {
    ALLOWED_MIME_TYPES: [
        "image/jpeg",
        "image/png",
        "image/webp",
    ],
    EXTENSION_MAP: {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
    },
    MAX_FILE_SIZE_BYTES: 2 * 1024 * 1024,
}

/**
 * average reading speed used for estimating article/chapter read times
 */
export const WORDS_PER_MINUTE = 200
