/**
 * theme toggle button — components/layout/theme-toggle.jsx
 *
 * minimal client control switching between paper ivory (light) and
 * moonlit ink (dark) themes using useSyncExternalStore without hydration flashes.
 */

"use client"

import { useSyncExternalStore } from "react"

const THEME_STORAGE_KEY = "storyblogs-theme"
const THEME_CHANGE_EVENT = "storyblogs-theme-change"

/**
 * resolves the active visual theme from document attribute or os preference.
 *
 * @returns {"light"|"dark"} active theme identifier
 */
function readCurrentTheme() {
    if (typeof document === "undefined") {
        return "light"
    }

    const explicitTheme = document.documentElement.getAttribute("data-theme")
    if (explicitTheme === "dark" || explicitTheme === "light") {
        return explicitTheme
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
}

/**
 * subscribes to manual theme toggles and os color-scheme changes.
 *
 * @param {Function} onStoreChange — react store listener callback
 * @returns {Function} cleanup function
 */
function subscribeThemeStore(onStoreChange) {
    if (typeof window === "undefined") {
        return () => {}
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    window.addEventListener(THEME_CHANGE_EVENT, onStoreChange)
    mediaQuery.addEventListener("change", onStoreChange)

    return () => {
        window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange)
        mediaQuery.removeEventListener("change", onStoreChange)
    }
}

/**
 * renders a compact theme toggle icon button.
 *
 * @returns {JSX.Element} theme toggle button
 */
export default function ThemeToggle() {
    const theme = useSyncExternalStore(
        subscribeThemeStore,
        readCurrentTheme,
        () => "light"
    )

    /**
     * toggles between light and dark modes and notifies subscribed listeners.
     */
    function handleToggleTheme() {
        const nextTheme = theme === "dark" ? "light" : "dark"
        document.documentElement.setAttribute("data-theme", nextTheme)

        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
        } catch {
            /* ignore storage quota or private mode failures */
        }

        window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
    }

    return (
        <button
            type="button"
            onClick={handleToggleTheme}
            title={theme === "dark" ? "Switch to Paper Light" : "Switch to Moonlit Dark"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted hover:text-foreground hover:border-border-hover transition-colors cursor-pointer"
        >
            {theme === "dark" ? (
                <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                >
                    <circle
                        cx="12"
                        cy="12"
                        r="4"
                    />
                    <path
                        strokeLinecap="round"
                        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
                    />
                </svg>
            ) : (
                <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                    />
                </svg>
            )}
        </button>
    )
}
