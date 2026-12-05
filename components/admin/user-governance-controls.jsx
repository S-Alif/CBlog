/**
 * user governance action panel — components/admin/user-governance-controls.jsx
 *
 * interactive staff controls for editing permanent roles, granting/revoking
 * temporary role clearances, issuing warnings, and banning/unbanning accounts.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import { useRouter } from "next/navigation"
import {
    ROLE_LABELS,
    ROLES,
    STAFF_ROLES,
} from "@/lib/constants/roles"
import { assignUserRolesAction } from "@/lib/actions/admin/assign-user-roles-action"
import {
    grantTemporaryRoleAction,
    revokeTemporaryRoleAction,
} from "@/lib/actions/admin/manage-temporary-role-action"
import {
    issueUserWarningAction,
    toggleUserBanAction,
} from "@/lib/actions/admin/moderate-user-action"

const ALL_ROLE_OPTIONS = Object.values(ROLES)

/**
 * renders expandable role, temporary grant, warning, and suspension controls for a user.
 *
 * @param {Object} props — control props
 * @param {Object} props.user — serialized user summary from getAdminUsersDirectory
 * @param {boolean} props.isSelf — true when row represents the signed-in staff actor
 * @param {boolean} props.canAssignRoles — true if staff actor holds ASSIGN_ROLES
 * @param {boolean} props.canWarnUsers — true if staff actor holds WARN_USER
 * @param {boolean} props.canBanUsers — true if staff actor holds BAN_USER
 * @param {boolean} props.canUnbanUsers — true if staff actor holds BAN_USER or HANDLE_BAN_APPEALS
 * @returns {JSX.Element|null} interactive governance panel or null when read-only
 */
export default function UserGovernanceControls({
    user,
    isSelf,
    canAssignRoles,
    canWarnUsers,
    canBanUsers,
    canUnbanUsers,
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [activePanel, setActivePanel] = useState(null)
    const [selectedRoles, setSelectedRoles] = useState(user.permanentRoles || [ROLES.READER])
    const [tempRole, setTempRole] = useState(ROLES.MODERATOR)
    const [durationDays, setDurationDays] = useState("7")
    const [tempReason, setTempReason] = useState("")
    const [warnReason, setWarnReason] = useState("")
    const [banReason, setBanReason] = useState("")
    const [feedback, setFeedback] = useState(null)

    const hasSuspensionAction = !isSelf && (user.isBanned ? canUnbanUsers : canBanUsers)
    const hasAnyAction = canAssignRoles || (canWarnUsers && !isSelf) || hasSuspensionAction

    if (!hasAnyAction) {
        return null
    }

    /**
     * toggles a panel open or closes it if already selected.
     *
     * @param {string} panelKey — panel identifier
     */
    function togglePanel(panelKey) {
        setFeedback(null)
        setActivePanel((current) => (current === panelKey ? null : panelKey))
    }

    /**
     * toggles checkbox selection for permanent role assignment.
     *
     * @param {string} roleKey — logical role key
     */
    function handleToggleRole(roleKey) {
        if (isSelf && roleKey === ROLES.ADMIN) {
            return
        }

        setSelectedRoles((current) => {
            if (current.includes(roleKey)) {
                return current.filter((item) => item !== roleKey)
            }
            return [
                ...current,
                roleKey,
            ]
        })
    }

    /**
     * submits permanent roles update to server action.
     *
     * @param {Event} event — form submit event
     */
    function handleSaveRoles(event) {
        event.preventDefault()
        setFeedback(null)

        startTransition(async () => {
            const response = await assignUserRolesAction({
                userId: user.id,
                roles: selectedRoles,
            })
            setFeedback(response)
            if (response?.success) {
                router.refresh()
            }
        })
    }

    /**
     * submits temporary staff role grant with duration and reason.
     *
     * @param {Event} event — form submit event
     */
    function handleGrantTempRole(event) {
        event.preventDefault()
        setFeedback(null)

        startTransition(async () => {
            const response = await grantTemporaryRoleAction({
                userId: user.id,
                role: tempRole,
                durationDays: Number(durationDays),
                reason: tempReason,
            })
            setFeedback(response)
            if (response?.success) {
                setTempReason("")
                router.refresh()
            }
        })
    }

    /**
     * revokes an active temporary role early.
     *
     * @param {string} roleKey — role identifier to revoke
     */
    function handleRevokeTempRole(roleKey) {
        setFeedback(null)

        startTransition(async () => {
            const response = await revokeTemporaryRoleAction({
                userId: user.id,
                role: roleKey,
            })
            setFeedback(response)
            if (response?.success) {
                router.refresh()
            }
        })
    }

    /**
     * issues a formal moderation warning on user profile.
     *
     * @param {Event} event — form submit event
     */
    function handleIssueWarning(event) {
        event.preventDefault()
        setFeedback(null)

        startTransition(async () => {
            const response = await issueUserWarningAction({
                userId: user.id,
                reason: warnReason,
            })
            setFeedback(response)
            if (response?.success) {
                setWarnReason("")
                setActivePanel(null)
                router.refresh()
            }
        })
    }

    /**
     * suspends or lifts suspension for the user account.
     *
     * @param {Event} event — form submit event
     */
    function handleToggleBan(event) {
        event.preventDefault()
        setFeedback(null)

        const actionMode = user.isBanned ? "unban" : "ban"

        startTransition(async () => {
            const response = await toggleUserBanAction({
                userId: user.id,
                action: actionMode,
                reason: actionMode === "ban" ? banReason : "",
            })
            setFeedback(response)
            if (response?.success) {
                setBanReason("")
                setActivePanel(null)
                router.refresh()
            }
        })
    }

    return (
        <div className="pt-3 border-t border-border space-y-3">
            {/* compact action bar */}
            <div className="flex flex-wrap items-center gap-2">
                {canAssignRoles && (
                    <>
                        <button
                            type="button"
                            onClick={() => togglePanel("roles")}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                activePanel === "roles"
                                    ? "border-accent bg-accent/10 text-accent"
                                    : "border-border bg-background text-foreground hover:bg-surface-hover"
                            }`}
                        >
                            Edit Roles
                        </button>
                        <button
                            type="button"
                            onClick={() => togglePanel("temp")}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                activePanel === "temp"
                                    ? "border-brass/40 bg-brass-surface text-brass"
                                    : "border-border bg-background text-foreground hover:bg-surface-hover"
                            }`}
                        >
                            Temp Role Grant
                        </button>
                    </>
                )}

                {canWarnUsers && !isSelf && (
                    <button
                        type="button"
                        onClick={() => togglePanel("warn")}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            activePanel === "warn"
                                ? "border-warning/40 bg-warning/10 text-warning"
                                : "border-border bg-background text-warning hover:bg-warning/10"
                        }`}
                    >
                        Warn User
                    </button>
                )}

                {hasSuspensionAction && (
                    <button
                        type="button"
                        onClick={() => togglePanel("ban")}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            user.isBanned
                                ? "border-success/35 bg-success/10 text-success hover:bg-success/20"
                                : "border-destructive/35 bg-destructive/10 text-destructive hover:bg-destructive/20"
                        }`}
                    >
                        {user.isBanned ? "Lift Suspension" : "Suspend Account"}
                    </button>
                )}
            </div>

            {/* server feedback banner */}
            {feedback && (
                <div
                    role="status"
                    className={`rounded-lg border px-3 py-2 text-xs ${
                        feedback.success
                            ? "border-success/30 bg-success/10 text-success"
                            : "border-destructive/30 bg-destructive/10 text-destructive"
                    }`}
                >
                    {feedback.message}
                </div>
            )}

            {/* permanent role checkboxes */}
            {activePanel === "roles" && canAssignRoles && (
                <form
                    onSubmit={handleSaveRoles}
                    className="rounded-xl border border-border bg-background p-4 space-y-3"
                >
                    <p className="text-xs font-semibold text-foreground">
                        Permanent Role Clearances
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ALL_ROLE_OPTIONS.map((roleKey) => {
                            const checked = selectedRoles.includes(roleKey)
                            const lockedSelfAdmin = isSelf && roleKey === ROLES.ADMIN

                            return (
                                <label
                                    key={roleKey}
                                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                                        checked
                                            ? "border-accent/40 bg-accent/10 text-foreground font-medium"
                                            : "border-border bg-surface text-muted"
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={lockedSelfAdmin || isPending}
                                        onChange={() => handleToggleRole(roleKey)}
                                    />
                                    <span className="truncate">
                                        {ROLE_LABELS[roleKey] || roleKey}
                                    </span>
                                </label>
                            )
                        })}
                    </div>

                    <div className="flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setActivePanel(null)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isPending || selectedRoles.length === 0}
                            className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                        >
                            {isPending ? "Saving..." : "Save Roles"}
                        </button>
                    </div>
                </form>
            )}

            {/* temporary operations role grant panel */}
            {activePanel === "temp" && canAssignRoles && (
                <div className="rounded-xl border border-border bg-background p-4 space-y-4">
                    {user.activeTemporaryRoles?.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                Active Temporary Clearances
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {user.activeTemporaryRoles.map((grant) => (
                                    <div
                                        key={grant.role}
                                        className="inline-flex items-center gap-2 rounded-lg border border-brass/35 bg-brass-surface px-2.5 py-1 text-xs text-brass"
                                    >
                                        <span>
                                            {grant.label} (until{" "}
                                            {new Date(grant.expiresAt).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                            })}
                                            )
                                        </span>
                                        <button
                                            type="button"
                                            disabled={isPending}
                                            onClick={() => handleRevokeTempRole(grant.role)}
                                            className="font-semibold underline hover:opacity-80 cursor-pointer"
                                        >
                                            Revoke
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <form
                        onSubmit={handleGrantTempRole}
                        className="space-y-3"
                    >
                        <p className="text-xs font-semibold text-foreground">
                            Grant Time-Limited Operations Role
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                                value={tempRole}
                                disabled={isPending}
                                onChange={(event) => setTempRole(event.target.value)}
                                aria-label="Temporary role"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                            >
                                {STAFF_ROLES.map((roleKey) => (
                                    <option
                                        key={roleKey}
                                        value={roleKey}
                                    >
                                        {ROLE_LABELS[roleKey] || roleKey}
                                    </option>
                                ))}
                            </select>

                            <input
                                type="number"
                                min={1}
                                max={90}
                                value={durationDays}
                                disabled={isPending}
                                onChange={(event) => setDurationDays(event.target.value)}
                                aria-label="Duration in days"
                                placeholder="Days (1-90)"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                            />

                            <input
                                type="text"
                                value={tempReason}
                                disabled={isPending}
                                onChange={(event) => setTempReason(event.target.value)}
                                placeholder="Grant reason (e.g. Queue coverage)"
                                aria-label="Temporary role reason"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setActivePanel(null)}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isPending}
                                className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                            >
                                {isPending ? "Granting..." : "Grant Temp Role"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* formal warning panel */}
            {activePanel === "warn" && canWarnUsers && !isSelf && (
                <form
                    onSubmit={handleIssueWarning}
                    className="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-3"
                >
                    <p className="text-xs font-semibold text-foreground">
                        Issue Formal Policy Warning
                    </p>
                    <input
                        type="text"
                        required
                        minLength={5}
                        maxLength={500}
                        value={warnReason}
                        disabled={isPending}
                        onChange={(event) => setWarnReason(event.target.value)}
                        placeholder="Describe the policy violation warning clearly..."
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setActivePanel(null)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-lg bg-warning px-3.5 py-1.5 text-xs font-semibold text-black hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                            {isPending ? "Recording..." : "Confirm Warning"}
                        </button>
                    </div>
                </form>
            )}

            {/* suspend / restore panel */}
            {activePanel === "ban" && hasSuspensionAction && (
                <form
                    onSubmit={handleToggleBan}
                    className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3"
                >
                    <p className="text-xs font-semibold text-foreground">
                        {user.isBanned
                            ? `Restore suspended account for ${user.name}?`
                            : `Suspend account for ${user.name}`}
                    </p>
                    {!user.isBanned && (
                        <input
                            type="text"
                            required
                            minLength={5}
                            maxLength={500}
                            value={banReason}
                            disabled={isPending}
                            onChange={(event) => setBanReason(event.target.value)}
                            placeholder="Reason for suspension (required)..."
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
                        />
                    )}
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setActivePanel(null)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isPending}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer ${
                                user.isBanned
                                    ? "bg-success hover:bg-success/90"
                                    : "bg-destructive hover:bg-destructive/90"
                            }`}
                        >
                            {isPending
                                ? "Updating..."
                                : user.isBanned
                                    ? "Lift Suspension"
                                    : "Confirm Suspension"}
                        </button>
                    </div>
                </form>
            )}
        </div>
    )
}
