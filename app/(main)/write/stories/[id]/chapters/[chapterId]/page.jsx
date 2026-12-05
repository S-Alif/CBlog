/**
 * edit chapter page — app/(main)/write/stories/[id]/chapters/[chapterId]/page.jsx
 *
 * screen for editing an existing chapter.
 * decrypts the chapter manuscript in server memory so the author can edit it.
 */

import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import { decryptStoryContent } from "@/lib/crypto/encryption"
import ChapterForm from "@/components/story/chapter-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Edit Chapter",
    description: "edit and update chapter manuscript.",
}

/**
 * edit chapter screen component.
 *
 * @param {Object} props — page props
 * @param {Promise<{ id: string, chapterId: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} edit chapter view
 */
export default async function EditChapterPage({ params }) {
    const session = await requirePermission(PERMISSIONS.WRITE_STORY)
    const { id, chapterId } = await params

    await connectToDatabase()
    const story = await Story.findById(id)
    const chapter = await Chapter.findById(chapterId)

    if (!story || !chapter) {
        notFound()
    }

    const isAuthor = story.author.toString() === session.userId
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

    if (!isAuthor && !isAdmin) {
        redirect("/unauthorized")
    }

    /* decrypt encrypted manuscript in server memory for author editing */
    let plainContent = ""
    try {
        plainContent = decryptStoryContent(chapter.content, chapter.iv, chapter.authTag)
    } catch {
        plainContent = "<p>Error: could not decrypt manuscript content.</p>"
    }

    const plainChapterData = {
        _id: chapter._id.toString(),
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        plainContent,
        isFree: chapter.isFree,
        status: chapter.status,
    }

    return (
        <EditorialPageView transitionKey={chapter._id.toString()}>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* navigation bar */}
            <StudioPageHeader
                eyebrow={`Editing Chapter ${chapter.chapterNumber}`}
                eyebrowTone="brass"
                title={story.title}
                description="Modifications will be re-encrypted using AES-256-GCM before storage."
                secondaryAction={{
                    href: `/write/stories/${id}`,
                    label: "← Back to Story",
                }}
            />

            {/* chapter authoring form */}
            <ChapterForm
                storyId={id}
                chapter={plainChapterData}
            />
            </div>
        </EditorialPageView>
    )
}
