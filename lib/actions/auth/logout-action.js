/**
 * logout server action — lib/actions/auth/logout-action.js
 *
 * clears the active session cookie and redirects to login.
 */

"use server"

import { deleteSession } from "@/lib/auth/session"
import { createAction } from "@/lib/actions/create-action"

/**
 * logs out the current user by deleting the session cookie.
 */
export const logoutAction = createAction({
    errorMessage: "failed to log out. please try again.",
    handler: async () => {
        await deleteSession()

        return {
            redirectTo: "/login",
        }
    },
})
