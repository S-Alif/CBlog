/**
 * unified action response helper — lib/actions/action-response.js
 *
 * standardizes the return shape for all server actions to
 * { success, message, data }.
 */

/**
 * builds a standardized server action response object.
 *
 * @param {Object} params — response fields
 * @param {boolean} params.success — whether the action completed without errors
 * @param {string} [params.message=""] — user-facing status or error message
 * @param {*} [params.data=null] — optional payload or field error map
 * @returns {{ success: boolean, message: string, data: * }} standardized response
 */
export function actionResponse({
    success,
    message = "",
    data = null,
}) {
    return {
        success: Boolean(success),
        message,
        data,
    }
}

/**
 * creates a standardized success response.
 *
 * @param {string} [message="action completed successfully"] — success message
 * @param {*} [data=null] — optional response payload
 * @returns {{ success: boolean, message: string, data: * }} success response
 */
export function actionSuccess(message = "action completed successfully", data = null) {
    return actionResponse({
        success: true,
        message,
        data,
    })
}

/**
 * creates a standardized error response.
 *
 * @param {string} [message="something went wrong. please try again."] — error message
 * @param {*} [data=null] — optional error details or field errors
 * @returns {{ success: boolean, message: string, data: * }} error response
 */
export function actionError(message = "something went wrong. please try again.", data = null) {
    return actionResponse({
        success: false,
        message,
        data,
    })
}
