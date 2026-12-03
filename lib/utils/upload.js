/**
 * server image upload utility — lib/utils/upload.js
 *
 * shared mime validation, size checks, and local storage persistence for
 * platform-hosted assets (user avatars and admin/curator opengraph images).
 */

import "server-only"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import crypto from "crypto"

/**
 * validates an uploaded image file and persists it under public/uploads/<subfolder>.
 *
 * @param {Object} params — upload parameters
 * @param {File} params.file — uploaded multipart File object
 * @param {string} params.subfolder — target subfolder under public/uploads (e.g. "avatars", "seo")
 * @param {string} params.filePrefix — filename prefix identifier (e.g. userId or route slug)
 * @param {Object} params.rules — constraints with ALLOWED_MIME_TYPES, EXTENSION_MAP, MAX_FILE_SIZE_BYTES
 * @param {string} [params.fieldName="image"] — form field key used in validation error causes
 * @returns {Promise<string|null>} relative public url path (/uploads/...) or null when no file present
 */
export async function saveUploadedImage({
    file,
    subfolder,
    filePrefix,
    rules,
    fieldName = "image",
}) {
    if (!file || typeof file !== "object" || file.size <= 0) {
        return null
    }

    if (!rules.ALLOWED_MIME_TYPES.includes(file.type)) {
        throw new Error("only jpeg, png, and webp images are allowed.", {
            cause: {
                [fieldName]: ["only jpeg, png, and webp images are allowed"],
            },
        })
    }

    if (file.size > rules.MAX_FILE_SIZE_BYTES) {
        const limitMb = Math.round(rules.MAX_FILE_SIZE_BYTES / (1024 * 1024))
        const errorText = `image size cannot exceed ${limitMb}mb.`

        throw new Error(errorText, {
            cause: {
                [fieldName]: [errorText],
            },
        })
    }

    const fileExtension = rules.EXTENSION_MAP[file.type] || "webp"
    const fileHash = crypto.randomBytes(8).toString("hex")
    const sanitizedPrefix = String(filePrefix || "asset")
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "asset"

    const fileName = `${sanitizedPrefix}-${fileHash}.${fileExtension}`
    const uploadsDirectory = path.join(process.cwd(), "public", "uploads", subfolder)

    await mkdir(uploadsDirectory, { recursive: true })

    const fileBytes = await file.arrayBuffer()
    const fileBuffer = Buffer.from(fileBytes)
    const targetFilePath = path.join(uploadsDirectory, fileName)

    await writeFile(targetFilePath, fileBuffer)

    return `/uploads/${subfolder}/${fileName}`
}
