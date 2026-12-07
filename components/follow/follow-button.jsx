/**
 * interactive follow writer button — components/follow/follow-button.jsx
 *
 * allows authenticated readers and writers with FOLLOW_WRITER clearance to
 * follow or unfollow creators cleanly from profiles, story jackets, and blogs.
 */

"use client"

import {
    useState,
    useTransition,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toggleFollowAction } from "@/lib/actions/follow/toggle-follow-action"

/**
 * renders follow/following toggle button or sign-in link with follower counter.
 *
 * @param {Object} props — button props
 * @param {string} props.targetUserId — target creator id
 * @param {string} props.authorName — display name used in accessible labels
 * @param {string} props.redirectPath — current route path for guest sign-in return
 * @param {boolean} props.initialIsFollowing — initial server follow state
 * @param {number} props.initialFollowersCount — initial follower count
 * @param {boolean} props.isLoggedIn — true when active member session exists
 * @param {boolean} props.isSelf — true when viewer is the target author
 * @param {boolean} props.canFollow — true when active roles include FOLLOW_WRITER
 * @param {"pill"|"compact"} [props.variant="pill"] — button sizing variant
 * @returns {JSX.Element|null} follow button control or null when viewing own account
 */
export default function FollowButton({
    targetUserId,
    authorName,
    redirectPath,
    initialIsFollowing,
    initialFollowersCount,
    isLoggedIn,
    isSelf,
    canFollow,
    variant = "pill",
}) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [isFollowing, setIsFollowing] = useState(Boolean(initialIsFollowing))
    const [followersCount, setFollowersCount] = useState(Number(initialFollowersCount || 0))
    const [errorMessage, setErrorMessage] = useState("")

    if (isSelf || !targetUserId) {
        return null
    }

    const paddingClass = variant === "compact"
        ? "px-3 py-1.5 text-xs rounded-xl"
        : "px-4 py-2 text-xs rounded-xl"

    if (!isLoggedIn) {
        return (
            <Link
                href={`/login?next=${encodeURIComponent(redirectPath)}`}
                className={`inline-flex items-center gap-2 border border-accent/35 bg-accent/10 font-semibold text-accent hover:bg-accent/15 transition-colors ${paddingClass}`}
            >
                <span>+ Follow</span>
                <span className="font-mono text-[11px] opacity-80">
                    {followersCount}
                </span>
            </Link>
        )
    }

    if (!canFollow) {
        return null
    }

    /**
     * toggles follow relationship via server action and syncs local state cleanly.
     */
    function handleToggleFollow() {
        setErrorMessage("")
        startTransition(async () => {
            const response = await toggleFollowAction({ targetUserId })

            if (response?.success && response.data) {
                setIsFollowing(Boolean(response.data.isFollowing))
                if (typeof response.data.followersCount === "number") {
                    setFollowersCount(response.data.followersCount)
                }
                router.refresh()
            } else {
                setErrorMessage(response?.message || "unable to update follow state")
            }
        })
    }

    return (
        <div className="inline-flex flex-col items-end gap-1">
            <button
                type="button"
                disabled={isPending}
                onClick={handleToggleFollow}
                aria-pressed={isFollowing}
                aria-label={isFollowing ? `Unfollow ${authorName}` : `Follow ${authorName}`}
                className={`inline-flex items-center gap-2 border font-semibold transition-colors disabled:opacity-50 cursor-pointer ${paddingClass} ${
                    isFollowing
                        ? "border-border bg-surface-elevated text-foreground hover:border-destructive/40 hover:text-destructive"
                        : "border-accent bg-accent text-accent-foreground hover:bg-accent-hover shadow-xs"
                }`}
            >
                <span>
                    {isPending
                        ? "Updating..."
                        : isFollowing
                            ? "Following"
                            : "+ Follow"}
                </span>
                <span className="font-mono text-[11px] opacity-85">
                    {followersCount}
                </span>
            </button>

            {errorMessage && (
                <p
                    role="alert"
                    className="text-[11px] text-destructive"
                >
                    {errorMessage}
                </p>
            )}
        </div>
    )
}
