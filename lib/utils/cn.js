/**
 * class name utility — lib/utils/cn.js
 *
 * merges tailwind classes without utility conflicts using clsx and tailwind-merge.
 */

import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * merges conditional and conflicting tailwind class names cleanly.
 *
 * @param {...(string|undefined|null|boolean)} inputs — class values to merge
 * @returns {string} resolved class string
 */
export function cn(...inputs) {
    return twMerge(clsx(inputs))
}
