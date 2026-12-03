import { z } from 'zod'

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(64, 'Password must be no more than 64 characters.')

export const administratorPasswordSchema = z
  .string()
  .min(12, 'Administrator password must be at least 12 characters.')
  .max(64, 'Administrator password must be no more than 64 characters.')
  .regex(/[a-z]/, 'Administrator password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Administrator password must include an uppercase letter.')
  .regex(/[0-9]/, 'Administrator password must include a number.')

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  phone: z.string().trim().min(7).max(30),
  role: z.enum(['customer', 'musician']),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
})

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
})

export type RegisterInput = z.infer<typeof registerSchema>
