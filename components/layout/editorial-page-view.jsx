/**
 * editorial view transition wrapper — components/layout/editorial-page-view.jsx
 *
 * wraps non-admin page roots in react 19 <ViewTransition> so navigating across
 * stories, chapters, essays, profiles, and creator studio screens plays smooth
 * directional page turns and crossfades between outgoing and incoming pages.
 */

import { ViewTransition } from "react"

const EDITORIAL_TRANSITION_MAP = {
    "nav-forward": "page-turn-forward",
    "nav-back": "page-turn-back",
    default: "editorial-crossfade",
}

/**
 * wraps page root content with react view transition choreography.
 *
 * @param {Object} props — wrapper props
 * @param {React.ReactNode} props.children — single root element of target page
 * @param {string} [props.transitionKey] — optional dynamic key (e.g. slug or chapter) for same-route page turns
 * @returns {JSX.Element} view transition wrapper
 */
export default function EditorialPageView({
    children,
    transitionKey,
}) {
    return (
        <ViewTransition
            key={transitionKey}
            enter={EDITORIAL_TRANSITION_MAP}
            exit={EDITORIAL_TRANSITION_MAP}
            share={EDITORIAL_TRANSITION_MAP}
            default="none"
        >
            {children}
        </ViewTransition>
    )
}
