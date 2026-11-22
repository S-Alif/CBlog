/**
 * homepage — app/page.jsx
 *
 * landing page for storyblogs. just a placeholder for now,
 * will be replaced with the real homepage in the discovery feature.
 * server component — no client js.
 */

export default function HomePage() {
    return (
        <div className="flex flex-1 items-center justify-center">
            {/* hero section */}
            <div className="text-center space-y-6 px-6">
                {/* brand name */}
                <h1 className="text-5xl font-bold tracking-tight text-foreground">
                    StoryBlogs
                </h1>

                {/* tagline */}
                <p className="text-xl text-muted max-w-lg mx-auto leading-relaxed">
                    A platform for bloggers and storytellers.
                    Write blogs for free, publish serialized stories,
                    and discover great content.
                </p>

                {/* status badge */}
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface border border-border text-sm text-muted">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Development in progress
                </div>
            </div>
        </div>
    )
}
