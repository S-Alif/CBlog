/**
 * main public route layout — app/(main)/layout.jsx
 *
 * wraps public reading, profile, subscription, and writer workspace routes
 * inside the unified sidebar, mobile floating dock, and editorial footer shell.
 */

import AppShell from "@/components/layout/app-shell"

/**
 * layout shell for public and member routes inside (main).
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — nested route page
 * @returns {JSX.Element} wrapped page layout
 */
export default function MainLayout({ children }) {
    return (
        <AppShell>
            {children}
        </AppShell>
    )
}
