/**
 * add chapter page — app/(main)/write/stories/[id]/chapters/new/page.jsx
 *
 * authoring screen for writing a new chapter in a story.
 */

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import connectToDatabase from "@/lib/db/connect"
import Story from "@/lib/db/models/story"
import Chapter from "@/lib/db/models/chapter"
import { requirePermission } from "@/lib/auth/permissions"
import { PERMISSIONS, ROLES, hasAnyRole } from "@/lib/constants/roles"
import ChapterForm from "@/components/story/chapter-form"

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
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
            {/* navigation bar */}
            <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        {story.title} — New Chapter
                    </h1>
                    <p className="text-xs text-muted">
                        Drafting Chapter {nextChapterNumber}. Content is encrypted with AES-256 before saving.
                    </p>
                </div>

                <Link
                    href={`/write/stories/${id}`}
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
                >
                    ← Back to Story
                </Link>
            </div>

            {/* chapter authoring form */}
            <ChapterForm
                storyId={id}
                suggestedChapterNumber={nextChapterNumber}
            />
        </div>
    )
}
