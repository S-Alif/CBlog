/**
 * robots.txt generator — app/robots.js
 *
 * controls search engine crawler directives for public content vs
 * private studio, admin, checkout, and api routes.
 */

import { PUBLIC_ENV } from "@/lib/constants/public-env"

/**
 * builds next.js robots metadata route output.
 *
 * @returns {Object} next.js MetadataRoute.Robots object
 */
export default function robots() {
    const baseUrl = PUBLIC_ENV.APP_URL.replace(/\/$/, "")

    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: [
                    "/admin/",
                    "/write/",
                    "/following",
                    "/settings",
                    "/api/",
                    "/purchase/",
                    "/subscribe/success",
                    "/unauthorized",
                ],
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
    }
}
