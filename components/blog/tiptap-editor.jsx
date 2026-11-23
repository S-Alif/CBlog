/**
 * rich text editor — components/blog/tiptap-editor.jsx
 *
 * prose-mirror based tiptap rich editor for authoring articles.
 * outputs semantic html directly and includes custom toolbar controls.
 */

"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import LinkExtension from "@tiptap/extension-link"
import Placeholder from "@tiptap/extension-placeholder"

/**
 * tiptap editor component with rich formatting toolbar.
 *
 * @param {Object} props — component props
 * @param {string} props.initialContent — pre-existing html content
 * @param {Function} props.onChange — callback fired with new html string
 * @returns {JSX.Element} rich text editor
 */
export default function TiptapEditor({
    initialContent = "",
    onChange,
}) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: {
                    levels: [2, 3],
                },
            }),
            LinkExtension.configure({
                openOnClick: false,
                HTMLAttributes: {
                    class: "text-accent underline underline-offset-2",
                },
            }),
            Placeholder.configure({
                placeholder: "Tell your story here...",
            }),
        ],
        content: initialContent,
        editorProps: {
            attributes: {
                class: "min-h-[350px] p-4 focus:outline-none text-foreground leading-relaxed",
            },
        },
        onUpdate: ({ editor: activeEditor }) => {
            const htmlContent = activeEditor.getHTML()
            if (onChange) {
                onChange(htmlContent)
            }
        },
        immediatelyRender: false,
    })

    if (!editor) {
        return (
            <div className="min-h-[350px] rounded-lg border border-border bg-surface p-4 text-sm text-muted">
                Loading editor...
            </div>
        )
    }

    /**
     * prompts user for a web link and applies it to selection.
     */
    function setLink() {
        const previousUrl = editor.getAttributes("link").href
        const url = window.prompt("URL", previousUrl)

        if (url === null) {
            return
        }

        if (url === "") {
            editor.chain().focus().extendMarkRange("link").unsetLink().run()
            return
        }

        editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
    }

    /* toolbar button active styling helper */
    const getButtonClass = (isActive) =>
        `rounded px-2.5 py-1 text-xs font-medium transition-colors ${
            isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-foreground hover:bg-surface-hover"
        }`

    return (
        <div className="rounded-lg border border-border bg-surface overflow-hidden">
            {/* toolbar action bar */}
            <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-hover p-2">
                {/* bold toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    className={getButtonClass(editor.isActive("bold"))}
                >
                    Bold
                </button>

                {/* italic toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    className={getButtonClass(editor.isActive("italic"))}
                >
                    Italic
                </button>

                {/* heading 2 toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                    className={getButtonClass(editor.isActive("heading", { level: 2 }))}
                >
                    H2
                </button>

                {/* heading 3 toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                    className={getButtonClass(editor.isActive("heading", { level: 3 }))}
                >
                    H3
                </button>

                {/* bullet list toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    className={getButtonClass(editor.isActive("bulletList"))}
                >
                    Bullet List
                </button>

                {/* ordered list toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    className={getButtonClass(editor.isActive("orderedList"))}
                >
                    Numbered
                </button>

                {/* blockquote toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                    className={getButtonClass(editor.isActive("blockquote"))}
                >
                    Quote
                </button>

                {/* code block toggle */}
                <button
                    type="button"
                    onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                    className={getButtonClass(editor.isActive("codeBlock"))}
                >
                    Code
                </button>

                {/* link toggle */}
                <button
                    type="button"
                    onClick={setLink}
                    className={getButtonClass(editor.isActive("link"))}
                >
                    Link
                </button>
            </div>

            {/* tiptap editor writable canvas */}
            <EditorContent editor={editor} />
        </div>
    )
}
