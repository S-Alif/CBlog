/**
 * shared formatting utilities — lib/utils/format.js
 *
 * client- and server-safe helpers for formatting usd cents, counts,
 * yyyy-mm month strings, and readable calendar dates across dashboards.
 */

/**
 * formats usd cents into readable dollar currency string.
 *
 * @param {number} cents — integer amount in usd cents
 * @returns {string} formatted dollar string
 */
export function formatUsdCents(cents) {
    const dollars = Number(cents || 0) / 100
    return `$${dollars.toFixed(2)}`
}

/**
 * formats integer counts with locale thousands separators.
 *
 * @param {number} value — numeric count
 * @returns {string} formatted count string
 */
export function formatIntegerCount(value) {
    return Number(value || 0).toLocaleString("en-US")
}

/**
 * formats a yyyy-mm string into compact month and year text.
 *
 * @param {string} monthKey — normalized month string (e.g. "2026-12")
 * @returns {string} formatted month label
 */
export function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
        return "Unscheduled"
    }

    const [
        yearText,
        monthText,
    ] = monthKey.split("-")
    const utcDate = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1))

    return utcDate.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    })
}

/**
 * formats an iso date string into compact readable date.
 *
 * @param {string|Date|null} dateValue — date value or iso string
 * @returns {string} formatted short date or dash
 */
export function formatShortDate(dateValue) {
    if (!dateValue) {
        return "—"
    }

    return new Date(dateValue).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    })
}
