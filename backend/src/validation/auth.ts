import { z } from 'zod'

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(64, 'Password must be no more than 64 characters.')

export const administratorPasswordSchema = passwordSchema

export const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).optional().default(''),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  password: passwordSchema,
  contactNumber: z.string().trim().min(7).max(38).nullable().optional().default(null),
  role: z.enum(['customer', 'musician']),
})

export const generatedMusicianStageNameSchema = z.string().refine(
  (stageName) => Array.from(stageName).length <= 150,
  'The generated musician stage name exceeds the 150-character limit. Shorten the name before creating the musician profile.',
)

export const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: z.string().trim().max(100).nullable().optional().default(''),
  lastName: z.string().trim().min(1).max(100),
  contactNumber: z.string().trim().min(7).max(38).nullable(),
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
