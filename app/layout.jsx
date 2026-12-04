/**
 * root layout — app/layout.jsx
 *
 * wraps every page in the app. sets up newsreader serif, inter sans,
 * jetbrains mono fonts, metadata defaults, and initial theme synchronization.
 */

import { Inter, JetBrains_Mono, Newsreader } from "next/font/google"
import { PUBLIC_ENV } from "@/lib/constants/public-env"
import { SEO_DEFAULTS } from "@/lib/constants/seo"
import "./globals.css"

/* editorial serif font — headlines, story titles, and long-form reading */
const newsreaderFont = Newsreader({
    variable: "--font-newsreader",
    subsets: ["latin"],
    style: [
        "normal",
        "italic",
    ],
    display: "swap",
})

/* primary ui sans font — navigation, buttons, forms, dashboards */
const interFont = Inter({
    variable: "--font-inter",
    subsets: ["latin"],
    display: "swap",
})

/* monospace font — technical badges, code snippets, slugs */
const jetbrainsMonoFont = JetBrains_Mono({
    variable: "--font-jetbrains-mono",
    subsets: ["latin"],
    display: "swap",
})

/* default meta for the whole site — overridden per route */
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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("storyblogs-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}})()`

/**
 * application root html shell.
 *
 * @param {Object} props — layout props
 * @param {React.ReactNode} props.children — rendered app content
 * @returns {JSX.Element} root html container
 */
export default function RootLayout({ children }) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={`${newsreaderFont.variable} ${interFont.variable} ${jetbrainsMonoFont.variable} h-full antialiased`}
        >
            <head>
                <script
                    dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
                />
            </head>
            {/* global body wrapper */}
            <body className="min-h-full flex flex-col font-sans bg-background text-foreground selection:bg-accent/15 selection:text-foreground">
                {children}
            </body>
        </html>
    )
}
