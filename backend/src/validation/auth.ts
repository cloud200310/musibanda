import { z } from 'zod'

export const passwordSchema = z
  .string()
  .length(8, 'Password must be exactly 8 characters.')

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
