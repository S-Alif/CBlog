/**
 * node esm alias loader — scripts/seed-loader.js
 *
 * maps @/* path imports from jsconfig.json to workspace root paths
 * so standalone cli scripts can reuse next.js models and helpers.
 */

import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { registerHooks } from "node:module"

const projectRoot = process.cwd()

/**
 * resolves the first matching file path for an @/ aliased specifier.
 *
 * @param {string} targetPath — absolute target path without guaranteed extension
 * @returns {string} existing file path on disk
 */
function resolveAliasTarget(targetPath) {
    const candidatePaths = [
        targetPath,
        `${targetPath}.js`,
        `${targetPath}.jsx`,
        path.join(targetPath, "index.js"),
    ]

    for (const candidatePath of candidatePaths) {
        if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
            return candidatePath
        }
    }

    return targetPath
}

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith("@/")) {
            const rawTarget = path.resolve(projectRoot, specifier.slice(2))
            const resolvedFile = resolveAliasTarget(rawTarget)

            return {
                url: pathToFileURL(resolvedFile).href,
                shortCircuit: true,
            }
        }

        return nextResolve(specifier, context)
    },
})
