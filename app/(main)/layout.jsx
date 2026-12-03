/**
 * main public route layout — app/(main)/layout.jsx
 *
 * wraps public reading, profile, subscription, and writer workspace routes
 * with the shared navigation header and editorial footer.
 */

import SiteHeader from "@/components/layout/site-header"
import SiteFooter from "@/components/layout/site-footer"

/**
 * layout shell for public and member routes inside (main).
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — nested route page
 * @returns {JSX.Element} wrapped page layout
 */
export default function MainLayout({ children }) {
    return (
        <div className="flex flex-1 flex-col">
            {/* shared global navbar */}
            <SiteHeader />

            {/* route page content */}
            <div className="flex-1">
                {children}
            </div>

            {/* shared global footer */}
            <SiteFooter />
        </div>
    )
}
