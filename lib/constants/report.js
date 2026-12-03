/**
 * report & moderation constants — lib/constants/report.js
 *
 * escalation thresholds, standardized report reasons, target types,
 * and enforcement decisions.
 */

/* unique open report count required to auto-flag content and allow staff story review */
export const REPORT_ESCALATION_THRESHOLD = 5

/**
 * standardized report reasons offered to readers and writers
 */
export const REPORT_REASONS = [
    {
        value: "plagiarism",
        label: "Plagiarism",
    },
    {
        value: "offensive",
        label: "Offensive content",
    },
    {
        value: "harassment",
        label: "Harassment",
    },
    {
        value: "spam",
        label: "Spam",
    },
    {
        value: "copyright",
        label: "Copyright violation",
    },
    {
        value: "misinformation",
        label: "Misinformation",
    },
    {
        value: "other",
        label: "Other",
    },
]

export const REPORT_REASON_VALUES = REPORT_REASONS.map((item) => item.value)

export const REPORT_TARGET_TYPES = [
    "blog",
    "story",
]

export const REPORT_STATUSES = [
    "pending",
    "flagged",
    "dismissed",
    "actioned",
]

export const REPORT_DECISIONS = [
    "dismiss",
    "warn",
    "remove",
    "ban",
]
