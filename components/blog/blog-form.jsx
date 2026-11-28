/**
 * blog editor form — components/blog/blog-form.jsx
 *
 * interactive authoring form for drafting, revising, and submitting blogs.
 * validates input on client with zod before invoking server actions.
 */

"use client"

import { useState, useTransition } from "react"
import TiptapEditor from "@/components/blog/tiptap-editor"
import { blogSchema } from "@/lib/blog/validation"
import { createBlogAction } from "@/lib/actions/blog/create-blog-action"
import { updateBlogAction } from "@/lib/actions/blog/update-blog-action"

/**
 * author form component for writing and editing articles.
 *
 * @param {Object} props — component props
 * @param {Object} [props.blog] — existing blog model data if editing
 * @param {boolean} [props.isAdmin] — whether current user has administrator role
 * @returns {JSX.Element} interactive blog form
 */
export default function BlogForm({
    blog,
    isAdmin = false,
}) {
    const isEditing = !!blog?._id
    const [isPending, startTransition] = useTransition()
    const [fieldErrors, setFieldErrors] = useState({})
    const [serverState, setServerState] = useState(null)

    const [content, setContent] = useState(blog?.content || "")
    const [actionType, setActionType] = useState("draft")
    const [showSeoSettings, setShowSeoSettings] = useState(false)

    /**
     * validates blog fields on client with zod and dispatches create/update action.
     *
     * @param {React.FormEvent<HTMLFormElement>} event — form submit event
     */
    function handleSubmit(event) {
        event.preventDefault()
        setServerState(null)

        const formData = new FormData(event.currentTarget)
        const parsed = blogSchema.safeParse({
            title: formData.get("title"),
            content,
            excerpt: formData.get("excerpt") || "",
            tags: formData.get("tags") || "",
            metaTitle: formData.get("metaTitle") || "",
            metaDescription: formData.get("metaDescription") || "",
            shareImage: formData.get("shareImage") || "",
            actionType,
        })

        if (!parsed.success) {
            setFieldErrors(parsed.error.flatten().fieldErrors)
            return
        }

        setFieldErrors({})

        startTransition(async () => {
            const response = isEditing
                ? await updateBlogAction({
                      ...parsed.data,
                      blogId: blog._id,
                  })
                : await createBlogAction(parsed.data)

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
            className="space-y-8"
        >
            {/* error notification banner */}
            {serverState?.message && !serverState?.success && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                    {serverState.message}
                </div>
            )}

            {/* article title input */}
            <div className="space-y-2">
                <input
                    id="title"
                    name="title"
                    type="text"
                    defaultValue={blog?.title || ""}
                    placeholder="Article Title..."
                    required
                    className="w-full bg-transparent text-3xl sm:text-4xl font-bold tracking-tight text-foreground placeholder:text-muted focus:outline-none"
                />
                {fieldErrors?.title && (
                    <p className="text-sm text-destructive">{fieldErrors.title[0]}</p>
                )}
            </div>

            {/* short excerpt / summary input */}
            <div className="space-y-1">
                <input
                    id="excerpt"
                    name="excerpt"
                    type="text"
                    defaultValue={blog?.excerpt || ""}
                    placeholder="Brief subtitle or summary..."
                    className="w-full bg-transparent text-base text-foreground-secondary placeholder:text-muted focus:outline-none"
                />
                {fieldErrors?.excerpt && (
                    <p className="text-sm text-destructive">{fieldErrors.excerpt[0]}</p>
                )}
            </div>

            {/* tags input */}
            <div className="space-y-1">
                <input
                    id="tags"
                    name="tags"
                    type="text"
                    defaultValue={blog?.tags?.join(", ") || ""}
                    placeholder="Tags (comma-separated, e.g. technology, fiction, guide)"
                    className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
            </div>

            {/* tiptap rich content editor */}
            <div className="space-y-2">
                <TiptapEditor
                    initialContent={content}
                    onChange={setContent}
                />
                {fieldErrors?.content && (
                    <p className="text-sm text-destructive">{fieldErrors.content[0]}</p>
                )}
            </div>

            {/* custom seo & open graph settings accordion */}
            <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
                <button
                    type="button"
                    onClick={() => setShowSeoSettings(!showSeoSettings)}
                    className="flex w-full items-center justify-between text-sm font-semibold text-foreground uppercase tracking-wider text-left"
                >
                    <span>SEO & Social Share Settings</span>
                    <span className="text-xs text-muted">
                        {showSeoSettings ? "Hide ▲" : "Show ▼"}
                    </span>
                </button>

                {showSeoSettings && (
                    <div className="space-y-4 pt-3 border-t border-border">
                        {/* custom meta title */}
                        <div className="space-y-1">
                            <label
                                htmlFor="metaTitle"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                Search Engine Title
                            </label>
                            <input
                                id="metaTitle"
                                name="metaTitle"
                                type="text"
                                defaultValue={blog?.seo?.metaTitle || ""}
                                placeholder="Custom title for Google search results"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                            />
                        </div>

                        {/* custom meta description */}
                        <div className="space-y-1">
                            <label
                                htmlFor="metaDescription"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                Search Engine Description
                            </label>
                            <textarea
                                id="metaDescription"
                                name="metaDescription"
                                rows={2}
                                defaultValue={blog?.seo?.metaDescription || ""}
                                placeholder="Brief 160 character description for search snippets"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors resize-none"
                            />
                        </div>

                        {/* external share image url */}
                        <div className="space-y-1">
                            <label
                                htmlFor="shareImage"
                                className="block text-xs font-medium text-foreground-secondary"
                            >
                                OpenGraph / Social Share Image URL
                            </label>
                            <input
                                id="shareImage"
                                name="shareImage"
                                type="url"
                                defaultValue={blog?.seo?.shareImage || ""}
                                placeholder="https://example.com/your-image.png"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none transition-colors"
                            />
                            <p className="text-xs text-muted">
                                external image link hosted by you (e.g. imgur, your host)
                            </p>
                            {fieldErrors?.shareImage && (
                                <p className="text-xs text-destructive">{fieldErrors.shareImage[0]}</p>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* action buttons toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border">
                {/* draft saving option */}
                <button
                    type="submit"
                    disabled={isPending}
                    onClick={() => setActionType("draft")}
                    className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-hover transition-colors disabled:opacity-50"
                >
                    {isPending && actionType === "draft" ? "Saving..." : "Save Draft"}
                </button>

                <div className="flex items-center gap-3">
                    {/* submit for editorial moderation */}
                    <button
                        type="submit"
                        disabled={isPending}
                        onClick={() => setActionType("submit")}
                        className="rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-ring transition-colors disabled:opacity-50"
                    >
                        {isPending && actionType === "submit"
                            ? "Submitting..."
                            : "Submit for Review"}
                    </button>

                    {/* admin direct publish button */}
                    {isAdmin && (
                        <button
                            type="submit"
                            disabled={isPending}
                            onClick={() => setActionType("publish")}
                            className="rounded-lg bg-success px-5 py-2.5 text-sm font-medium text-white hover:bg-success/90 transition-colors disabled:opacity-50"
                        >
                            {isPending && actionType === "publish"
                                ? "Publishing..."
                                : "Publish Immediately"}
                        </button>
                    )}
                </div>
            </div>
        </form>
    )
}
