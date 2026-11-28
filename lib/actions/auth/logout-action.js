/**
 * logout server action — lib/actions/auth/logout-action.js
 *
 * clears the active session cookie and redirects to login.
 */

"use server"

import { deleteSession } from "@/lib/auth/session"
import { createAction } from "@/lib/actions/create-action"

const handleLogout = createAction({
    errorMessage: "failed to log out. please try again.",
    handler: async () => {
        await deleteSession()

        return {
            redirectTo: "/login",
        }
    },
})

/**
 * logs out the current user by deleting the session cookie.
 *
 * @returns {Promise<void>} redirects to login page
 */
export async function logoutAction() {
    return handleLogout()
}
