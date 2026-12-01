/**
 * role gate component — components/auth/role-gate.jsx
 *
 * declarative component for conditionally rendering children
 * based on the user's logical roles or permissions.
 * uses client-safe role helpers so .env db codes never touch client bundles.
 */

import { hasAnyRole, hasPermission } from "@/lib/constants/roles"

/**
 * renders children only when active user meets role or permission criteria.
 *
 * @param {Object} props — component props
 * @param {string|string[]} [props.userRoles] — active user role key(s)
 * @param {string} [props.userRole] — fallback single role string
 * @param {string|string[]} [props.allowedRoles] — acceptable role keys
 * @param {string} [props.requiredPermission] — specific permission key
 * @param {React.ReactNode} props.children — content rendered if authorized
 * @param {React.ReactNode} [props.fallback] — content rendered if unauthorized
 * @returns {React.ReactNode} authorized children or fallback
 */
export default function RoleGate({
    userRoles,
    userRole,
    allowedRoles,
    requiredPermission,
    children,
    fallback = null,
}) {
    const activeRoles = userRoles || userRole

    /* check specific permission requirement */
    if (requiredPermission && !hasPermission(activeRoles, requiredPermission)) {
        return fallback
    }

    /* check role membership requirement */
    if (allowedRoles && !hasAnyRole(activeRoles, allowedRoles)) {
        return fallback
    }

    /* render protected children when all checks pass */
    return children
}
