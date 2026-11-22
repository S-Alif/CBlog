/**
 * mongodb connection handler — lib/db/connect.js
 *
 * caches the connection across hot reloads in dev and serverless invocations.
 * without caching mongoose creates a new pool on every request in dev.
 */

import mongoose from "mongoose"

const MONGODB_URI = process.env.MONGODB_URI

/**
 * global connection cache container.
 * prevents pooling leaks when next.js reloads files in development.
 */
let cached = global.mongoose

if (!cached) {
    cached = global.mongoose = {
        connection: null,
        promise: null,
    }
}

/**
 * connects to mongodb or returns the cached active connection.
 * safe to call across server components and actions.
 *
 * @returns {Promise<mongoose.Connection>} active mongoose connection instance
 */
async function connectToDatabase() {
    if (!MONGODB_URI) {
        throw new Error(
            "mongodb uri is missing. set MONGODB_URI in .env.local"
        )
    }

    /* reuse existing connection if we already connected */
    if (cached.connection) {
        return cached.connection
    }

    /* establish fresh connection promise if one isn't currently connecting */
    if (!cached.promise) {
        const options = {
            bufferCommands: false,
            maxPoolSize: 10,
        }

        cached.promise = mongoose
            .connect(MONGODB_URI, options)
            .then((mongooseInstance) => mongooseInstance.connection)
    }

    /* wait for connection promise and store reference */
    cached.connection = await cached.promise
    return cached.connection
}

export default connectToDatabase
