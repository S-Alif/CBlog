/**
 * server-only environment constants — lib/constants/server-env.js
 *
 * centralized, validated access to all sensitive server environment variables.
 * protected by "server-only" so importing this module from a client component
 * fails the build immediately.
 */

import "server-only"
import { ROLES } from "@/lib/constants/roles"
import { getEnvVariable } from "@/lib/utils/env"

/**
 * session and cookie security settings
 */
export const SESSION_CONFIG = {
    COOKIE_NAME: "storyblogs-session",
    DURATION_MS: 8 * 60 * 60 * 1000,
    EXPIRATION_STRING: "8h",
    JWT_ALGORITHM: "HS256",
}

/**
 * reads the database connection string lazily so build-time imports never crash.
 *
 * @returns {string} mongodb connection uri
 */
export function getMongoUri() {
    return getEnvVariable("MONGODB_URI")
}

/**
 * reads the jwt and encryption secret key.
 *
 * @returns {string} auth secret string
 */
export function getAuthSecret() {
    return getEnvVariable("AUTH_SECRET")
}

/**
 * checks whether the app is running in production mode.
 *
 * @returns {boolean} true if NODE_ENV === "production"
 */
export function isProductionEnv() {
    return process.env.NODE_ENV === "production"
}

/**
 * reads stripe server credentials lazily at request time.
 *
 * @returns {{ secretKey: string, webhookSecret: string, subscriptionPriceId: string }} stripe config
 */
export function getStripeEnv() {
    return {
        secretKey: process.env.STRIPE_SECRET_KEY || "",
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
        subscriptionPriceId: process.env.STRIPE_SUBSCRIPTION_PRICE_ID || "",
    }
}

/**
 * reads the opaque database role codes from .env, keyed by logical role key.
 * never pass these codes to client components or public responses.
 *
 * @returns {Object<string, string>} map of logical role key -> opaque db role code
 */
export function getEnvRoleCodes() {
    return {
        [ROLES.READER]: getEnvVariable("ROLE_CODE_READER"),
        [ROLES.WRITER]: getEnvVariable("ROLE_CODE_WRITER"),
        [ROLES.EDITOR]: getEnvVariable("ROLE_CODE_EDITOR"),
        [ROLES.MODERATOR]: getEnvVariable("ROLE_CODE_MODERATOR"),
        [ROLES.SUPPORT]: getEnvVariable("ROLE_CODE_SUPPORT"),
        [ROLES.FINANCE]: getEnvVariable("ROLE_CODE_FINANCE"),
        [ROLES.CURATOR]: getEnvVariable("ROLE_CODE_CURATOR"),
        [ROLES.ADMIN]: getEnvVariable("ROLE_CODE_ADMIN"),
    }
}
