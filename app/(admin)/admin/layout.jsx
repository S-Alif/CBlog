/**
 * staff hub layout — app/(admin)/admin/layout.jsx
 *
 * layout wrapper for operations staff pages.
 * verifies live staff role clearance and mounts the unified sidebar and mobile dock shell.
 */

import AppShell from "@/components/layout/app-shell"
import { requireRole } from "@/lib/auth/permissions"
import { STAFF_ROLES } from "@/lib/constants/roles"

export const instant = false

export const metadata = {
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * staff hub layout component.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — child routes
 * @returns {Promise<JSX.Element>} staff layout
 */
export default async function AdminLayout({ children }) {
    await requireRole(STAFF_ROLES)

    return (
        <AppShell
            mode="admin"
            showFooter={false}
        >
            {children}
        </AppShell>
    )
}
