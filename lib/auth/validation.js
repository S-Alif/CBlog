/**
 * auth and profile validation schemas — lib/auth/validation.js
 *
 * zod validation rules for authentication and user profile edits.
 * validates data integrity before reaching mongo models.
 */

import { z } from "zod"

/**
 * validation schema for user registration.
 * requires reasonable name length and strong password rules.
 */
export const signupSchema = z.object({
    name: z
        .string()
        .min(2, { message: "name must be at least 2 characters" })
        .max(50, { message: "name cannot exceed 50 characters" })
        .trim(),
    email: z
        .string()
        .email({ message: "please enter a valid email address" })
        .trim()
        .toLowerCase(),
    password: z
        .string()
        .min(8, { message: "password must be at least 8 characters" })
        .regex(/[a-zA-Z]/, { message: "password must contain at least one letter" })
        .regex(/[0-9]/, { message: "password must contain at least one number" })
        .regex(/[^a-zA-Z0-9]/, { message: "password must contain at least one special character" }),
    role: z
        .enum(["reader", "writer"], { message: "role must be either reader or writer" })
        .default("reader"),
})

/**
 * validation schema for user login.
 */
export const loginSchema = z.object({
    email: z
        .string()
        .email({ message: "please enter a valid email address" })
        .trim()
        .toLowerCase(),
    password: z
        .string()
        .min(1, { message: "password is required" }),
})

/**
 * validation schema for requesting a password reset email.
 */
export const forgotPasswordSchema = z.object({
    email: z
        .string()
        .email({ message: "please enter a valid email address" })
        .trim()
        .toLowerCase(),
})

/**
 * validation schema for resetting password with a token.
 */
export const resetPasswordSchema = z.object({
    token: z
        .string()
        .min(1, { message: "reset token is required" }),
    password: z
        .string()
        .min(8, { message: "password must be at least 8 characters" })
        .regex(/[a-zA-Z]/, { message: "password must contain at least one letter" })
        .regex(/[0-9]/, { message: "password must contain at least one number" })
        .regex(/[^a-zA-Z0-9]/, { message: "password must contain at least one special character" }),
})

/**
 * validation schema for user profile updates.
 */
export const profileUpdateSchema = z.object({
    name: z
        .string()
        .min(2, { message: "name must be at least 2 characters" })
        .max(50, { message: "name cannot exceed 50 characters" })
        .trim(),
    username: z
        .string()
        .min(3, { message: "username must be at least 3 characters" })
        .max(30, { message: "username cannot exceed 30 characters" })
        .regex(/^[a-z0-9_-]+$/, { message: "username can only contain lowercase letters, numbers, underscores, and dashes" })
        .trim()
        .toLowerCase()
        .optional()
        .or(z.literal("")),
    bio: z
        .string()
        .max(500, { message: "bio cannot exceed 500 characters" })
        .trim()
        .optional(),
    website: z
        .string()
        .url({ message: "please enter a valid website url" })
        .trim()
        .optional()
        .or(z.literal("")),
    twitter: z
        .string()
        .max(50, { message: "twitter handle is too long" })
        .trim()
        .optional(),
    github: z
        .string()
        .max(50, { message: "github username is too long" })
        .trim()
        .optional(),
    linkedin: z
        .string()
        .max(100, { message: "linkedin handle is too long" })
        .trim()
        .optional(),
})
