/**
 * chapter editor form — components/story/chapter-form.jsx
 *
 * authoring form for serialized chapters.
 * validates input on client with zod before encrypting and saving via server actions.
 */

"use client"

import { useState, useTransition } from "react"
import TiptapEditor from "@/components/blog/tiptap-editor"
import { chapterSchema } from "@/lib/story/validation"
import { createChapterAction } from "@/lib/actions/story/create-chapter-action"
import { updateChapterAction } from "@/lib/actions/story/update-chapter-action"

/**
 * chapter author form component.
 *
 * @param {Object} props — component props
 * @param {string} props.storyId — parent story identifier
 * @param {Object} [props.chapter] — existing chapter if editing
 * @param {number} [props.suggestedChapterNumber] — next sequential number
 * @returns {JSX.Element} chapter authoring form
 */
export default function ChapterForm({
    storyId,
    chapter,
    suggestedChapterNumber = 1,
}) {
    const isEditing = !!chapter?._id
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)
    const [content, setContent] = useState(chapter?.plainContent || "")

    /**
     * validates chapter fields on client with zod and saves encrypted manuscript.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = chapterSchema.safeParse({
            title: formData.get("title"),
            chapterNumber: Number(formData.get("chapterNumber")),
            content,
            isFree: formData.get("isFree") === "on",
            status: formData.get("status") || "published",
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = isEditing
                ? await updateChapterAction({
                      ...parsed.data,
                      chapterId: chapter._id,
                  })
                : await createChapterAction({
                      ...parsed.data,
                      storyId,
                  })

            if (response) {
                setServerState(response)
                if (!response.success && response.data && typeof response.data === "object") {
                    setFieldErrors(response.data)
                }
            }
        })
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6"
        >
            {/* error notification banner */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* chapter number and title inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                    <label
                        htmlFor="chapterNumber"
                        className="block text-xs font-medium text-foreground"
                    >
                        Chapter #
                    </label>
                    <input
                        id="chapterNumber"
                        name="chapterNumber"
                        type="number"
                        min={1}
                        defaultValue={chapter?.chapterNumber || suggestedChapterNumber}
                        required
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground focus:border-accent focus:outline-none transition-colors"
                    />
                    {fieldErrors?.chapterNumber && (
                        <p className="text-xs text-destructive">{fieldErrors.chapterNumber[0]}</p>
                    )}
                </div>

                <div className="sm:col-span-3 space-y-1">
                    <label
                        htmlFor="title"
                        className="block text-xs font-medium text-foreground"
                    >
                        Chapter Title
                    </label>
                    <input
                        id="title"
                        name="title"
                        type="text"
                        defaultValue={chapter?.title || ""}
                        placeholder="e.g. The Whispering Forest"
                        required
                        className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground focus:border-accent focus:outline-none transition-colors"
                    />
                    {fieldErrors?.title && (
                        <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
                    )}
                </div>
            </div>

            {/* tiptap rich editor for chapter content */}
            <div className="space-y-2">
                <label className="block text-xs font-medium text-foreground">
                    Chapter Content (Encrypted at rest with AES-256)
                </label>
                <TiptapEditor
                    initialContent={content}
                    onChange={setContent}
                />
                {fieldErrors?.content && (
                    <p className="text-xs text-destructive">{fieldErrors.content[0]}</p>
                )}
            </div>

            {/* free access and publication options */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
                {/* free chapter override toggle */}
                <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                    <input
                        type="checkbox"
                        name="isFree"
                        defaultChecked={chapter?.isFree || false}
                        className="rounded border-border text-accent focus:ring-accent"
                    />
                    <span>Make this chapter free for all readers</span>
                </label>

                {/* draft vs published */}
                <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                            type="radio"
                            name="status"
                            value="published"
                            defaultChecked={!chapter || chapter.status === "published"}
                            className="text-accent focus:ring-accent"
                        />
                        <span>Published</span>
                    </label>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                            type="radio"
                            name="status"
                            value="draft"
                            defaultChecked={chapter?.status === "draft"}
                            className="text-accent focus:ring-accent"
                        />
                        <span>Draft</span>
                    </label>
                </div>
            </div>

            {/* save chapter button */}
            <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-accent px-6 py-2.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring transition-colors disabled:opacity-50"
            >
                {isPending ? "Encrypting & Saving..." : isEditing ? "Update Chapter" : "Publish Chapter"}
            </button>
        </form>
    )
}
