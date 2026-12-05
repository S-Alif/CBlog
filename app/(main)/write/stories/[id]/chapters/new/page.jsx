/**
 * add chapter page — app/(main)/write/stories/[id]/chapters/new/page.jsx
 *
 * authoring screen for writing a new chapter in a story.
 */

import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import ChapterForm from "@/components/story/chapter-form"
import StudioPageHeader from "@/components/writer/studio-page-header"
import EditorialPageView from "@/components/layout/editorial-page-view"

export const instant = false

export const metadata = {
    title: "Write New Chapter",
    description: "compose and encrypt a new chapter for your story on storyblogs.",
}

/**
 * add chapter screen component.
 *
 * @param {Object} props — page props
 * @param {Promise<{ id: string }>} props.params — async route parameters
 * @returns {Promise<JSX.Element>} add chapter view
 */
export default async function AddChapterPage({ params }) {
    const session = await requirePermission(PERMISSIONS.WRITE_STORY)
    const { id } = await params

    await connectToDatabase()
    const story = await Story.findById(id)

    if (!story) {
        notFound()
    }

    const isAuthor = story.author.toString() === session.userId
    const isAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

    if (!isAuthor && !isAdmin) {
        redirect("/unauthorized")
    }

    /* determine next chapter number based on highest existing */
    const highestChapter = await Chapter.findOne({ story: id })
        .sort({ chapterNumber: -1 })
        .select("chapterNumber")

    const nextChapterNumber = highestChapter ? highestChapter.chapterNumber + 1 : 1

    return (
        <EditorialPageView>
            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
            {/* navigation bar */}
            <StudioPageHeader
                eyebrow={`Chapter ${nextChapterNumber} Draft`}
                eyebrowTone="brass"
                title={story.title}
                description={`Drafting Chapter ${nextChapterNumber}. Content is encrypted with AES-256 before saving.`}
                secondaryAction={{
                    href: `/write/stories/${id}`,
                    label: "← Back to Story",
                }}
            />

            {/* chapter authoring form */}
            <ChapterForm
                storyId={id}
                suggestedChapterNumber={nextChapterNumber}
            />
            </div>
        </EditorialPageView>
    )
}
