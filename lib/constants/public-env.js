/**
 * public environment constants — lib/constants/public-env.js
 *
 * client-safe environment values prefixed with NEXT_PUBLIC_.
 * never read or export secret keys from this module.
 */

/**
 * public configuration accessible in both server and client bundles
 */
export const PUBLIC_ENV = {
    APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
}
