/**
 * pricing & monetization constants — lib/constants/pricing.js
 *
 * shared pricing defaults, revenue split ratios, subscription terms,
 * and monthly purchase/preview limits.
 */

/**
 * platform monetization defaults and thresholds
 */
export const PRICING_CONSTANTS = {
    DEFAULT_WRITER_CHAPTER_PRICE: 0.50,
    DEFAULT_PLATFORM_CHAPTER_PRICE: 0.35,
    MIN_CHAPTER_PRICE: 0.15,
    MAX_CHAPTER_PRICE: 5.00,
    DEFAULT_BUNDLE_DISCOUNT_PERCENT: 15,
    MAX_BUNDLE_DISCOUNT_PERCENT: 50,
    WRITER_REVENUE_SHARE: 0.70,
    PLATFORM_REVENUE_SHARE: 0.30,
    MAX_FREE_PREVIEW_STORIES: 2,
    MAX_MONTHLY_FULL_PURCHASES: 3,
    SUBSCRIPTION_PRICE_USD: 3.99,
    SUBSCRIPTION_MONTHLY_SLOTS: 3,
    SHORT_STORY_CHAPTER_LIMIT: 3,
}
