/**
 * auth validation schemas — lib/auth/validation.js
 *
 * zod validation rules for all authentication forms.
 * ensures input shape and password strength before hitting the database.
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
