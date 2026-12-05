/**
 * creator studio section header — components/writer/studio-page-header.jsx
 *
 * consistent editorial masthead used across writer dashboard, article archive,
 * story management, and chapter drafting routes for streamlined hierarchy.
 */

import Link from "next/link"

/**
 * renders a responsive studio header with eyebrow label, serif title, description, and actions.
 *
 * @param {Object} props — header props
 * @param {string} props.eyebrow — uppercase category kicker
 * @param {string} props.title — primary h1 heading
 * @param {string} props.description — supporting subtitle
 * @param {{ href: string, label: string }|null} [props.primaryAction=null] — primary accent button link
 * @param {{ href: string, label: string }|null} [props.secondaryAction=null] — secondary bordered link
 * @param {string} [props.eyebrowTone="accent"] — accent color variant ("accent" or "brass")
 * @returns {JSX.Element} editorial studio header block
 */
export default function StudioPageHeader({
    eyebrow,
    title,
    description,
    primaryAction = null,
    secondaryAction = null,
    eyebrowTone = "accent",
}) {
    const eyebrowClass = eyebrowTone === "brass"
        ? "text-brass"
        : "text-accent"

    return (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t-2 border-foreground/85 pt-4 pb-2">
            <div className="space-y-1.5 min-w-0">
                <span className={`text-[11px] font-semibold uppercase tracking-widest block ${eyebrowClass}`}>
                    {eyebrow}
                </span>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground break-words">
                    {title}
                </h1>
                <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                    {description}
                </p>
            </div>

            {(secondaryAction || primaryAction) && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {secondaryAction && (
                        <Link
                            href={secondaryAction.href}
                            className="inline-flex items-center rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:border-accent hover:text-accent transition-colors min-h-[38px]"
                        >
                            {secondaryAction.label}
                        </Link>
                    )}

                    {primaryAction && (
                        <Link
                            href={primaryAction.href}
                            className="inline-flex items-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover transition-colors shadow-xs min-h-[38px]"
                        >
                            {primaryAction.label}
                        </Link>
                    )}
                </div>
            )}
        </div>
    )
}
