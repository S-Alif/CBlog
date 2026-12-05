/**
 * creator studio workspace layout — app/(main)/write/layout.jsx
 *
 * enforces non-indexed studio metadata while delegating studio navigation cleanly
 * to the persistent left sidebar and mobile floating dock/drawer shell.
 */

export const metadata = {
    robots: {
        index: false,
        follow: false,
    },
}

/**
 * wraps creator authoring routes inside the parent sidebar shell cleanly.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — active creator workspace view
 * @returns {JSX.Element} studio pass-through wrapper
 */
export default function CreatorStudioLayout({ children }) {
    return (
        <>
            {children}
        </>
    )
}
