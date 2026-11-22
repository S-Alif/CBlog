/**
 * role gate component — components/auth/role-gate.jsx
 *
 * declarative component for conditionally rendering children
 * based on the user's role or permission.
 * accepts optional fallback element for denied state.
 */

import { hasPermission } from "@/lib/auth/permissions"

/**
 * renders children only when active user meets role or permission criteria.
 *
 * @param {Object} props — component props
 * @param {string} [props.userRole] — current user's role string
 * @param {string|string[]} [props.allowedRoles] — acceptable roles
 * @param {string} [props.requiredPermission] — specific permission key
 * @param {React.ReactNode} props.children — content rendered if authorized
 * @param {React.ReactNode} [props.fallback] — content rendered if unauthorized
 * @returns {React.ReactNode} authorized children or fallback
 */
export default function RoleGate({
    userRole,
    allowedRoles,
    requiredPermission,
    children,
    fallback = null,
}) {
    /* check specific permission requirement */
    if (requiredPermission) {
        const isPermitted = hasPermission(userRole, requiredPermission)
        if (!isPermitted) {
            return fallback
        }
    }

    /* check role membership requirement */
    if (allowedRoles) {
        const rolesArray = Array.isArray(allowedRoles)
            ? allowedRoles
            : [allowedRoles]

        if (!rolesArray.includes(userRole)) {
            return fallback
        }
    }

    /* render protected children when all checks pass */
    return children
}
