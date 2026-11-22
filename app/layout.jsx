/**
 * root layout — app/layout.jsx
 *
 * wraps every page in the app. sets up fonts (inter + jetbrains mono),
 * base html structure, and global styles. this is a server component
 * so no client js ships from here.
 */

import { Inter, JetBrains_Mono } from "next/font/google"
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
    title: {
        default: "StoryBlogs — Read and Write Stories & Blogs",
        template: "%s | StoryBlogs",
    },
    description: "A platform for bloggers and storytellers. Write blogs for free, publish serialized stories, and discover great content.",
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
