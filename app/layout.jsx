/**
 * root layout — app/layout.jsx
 *
 * wraps every page in the app. sets up fonts (inter + jetbrains mono),
 * base html structure, and global styles. this is a server component
 * so no client js ships from here.
 */

import { Inter, JetBrains_Mono } from "next/font/google"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { SEO_DEFAULTS } from "@/lib/constants/seo"
import "./globals.css"

/* primary body font — clean, modern, good readability */
const interFont = Inter({
    variable: "--font-inter",
    subsets: ["latin"],
    display: "swap",
})

/* monospace font — for code snippets and technical stuff */
const jetbrainsMonoFont = JetBrains_Mono({
    variable: "--font-jetbrains-mono",
    subsets: ["latin"],
    display: "swap",
})

/* default meta for the whole site — gets overridden per page */
export const metadata = {
    metadataBase: new URL(PUBLIC_ENV.APP_URL),
    title: {
        default: SEO_DEFAULTS.DEFAULT_TITLE,
        template: SEO_DEFAULTS.TITLE_TEMPLATE,
    },
    description: SEO_DEFAULTS.DEFAULT_DESCRIPTION,
    openGraph: {
        siteName: SEO_DEFAULTS.SITE_NAME,
        type: SEO_DEFAULTS.DEFAULT_OG_TYPE,
        title: SEO_DEFAULTS.DEFAULT_TITLE,
        description: SEO_DEFAULTS.DEFAULT_DESCRIPTION,
    },
    twitter: {
        card: SEO_DEFAULTS.TWITTER_CARD,
        title: SEO_DEFAULTS.DEFAULT_TITLE,
        description: SEO_DEFAULTS.DEFAULT_DESCRIPTION,
    },
}

export default function RootLayout({ children }) {
    return (
        <html
            lang="en"
            className={`${interFont.variable} ${jetbrainsMonoFont.variable} h-full antialiased`}
        >
            {/* global body wrapper */}
            <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
                {children}
            </body>
        </html>
    )
}
