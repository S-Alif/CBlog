/**
 * story and chapter access verification — lib/story/access.js
 *
 * determines whether an active reader or staff member has clearance
 * to access and decrypt a chapter manuscript.
 */

/**
 * verifies access permissions for an individual chapter.
 *
 * @param {Object} params — evaluation context
 * @param {Object} params.chapter — chapter mongoose document
 * @param {Object} params.story — parent story document
 * @param {string} [params.userId] — authenticated user id
 * @param {string} [params.userRole] — authenticated user role
 * @returns {{ hasAccess: boolean, accessType: string, chapterPrice: number }} access result
 */
export function checkChapterAccess({
    chapter,
    story,
    userId,
    userRole,
}) {
    const isAuthor = Boolean(userId && story?.author && userId === story.author.toString())
    const isStaff = ["admin", "moderator", "editor"].includes(userRole)
    const isFree = Boolean(chapter?.isFree || (story?.isFreePreview && chapter?.chapterNumber === 1))

    const chapterPrice = typeof chapter?.price === "number" && chapter.price > 0
        ? chapter.price
        : 0.50

    if (isAuthor) {
        return {
            hasAccess: true,
            accessType: "author",
            chapterPrice,
        }
    }

    if (isStaff) {
        return {
            hasAccess: true,
            accessType: "staff",
            chapterPrice,
        }
    }

    if (isFree) {
        return {
            hasAccess: true,
            accessType: "free",
            chapterPrice: 0,
        }
    }

    /* locked chapter requiring story purchase or subscription pass */
    return {
        hasAccess: false,
        accessType: "locked",
        chapterPrice,
    }
}
