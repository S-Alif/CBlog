/**
 * staff hub root — app/(admin)/admin/page.jsx
 *
 * default entrypoint for the staff portal.
 * redirects directly to the blog moderation queue.
 */

import { redirect } from "next/navigation"

/**
 * redirects staff to the moderation queue dashboard.
 */
export default function AdminRootPage() {
    redirect("/admin/moderation")
}
