import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { pool } from '../db/pool.js'
import { administratorPasswordSchema, registerSchema } from '../validation/auth.js'

async function createAdministrator() {
  const firstName = process.env.ADMIN_FIRST_NAME?.trim()
  const middleName = process.env.ADMIN_MIDDLE_NAME?.trim() ?? ''
  const lastName = process.env.ADMIN_LAST_NAME?.trim()
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const contactNumber = process.env.ADMIN_CONTACT_NUMBER?.trim() || null
  const password = process.env.ADMIN_PASSWORD
  if (!firstName || !lastName || !email || !password) {
    throw new Error('Set ADMIN_FIRST_NAME, ADMIN_LAST_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD for this command.')
  }
  const parsedPassword = administratorPasswordSchema.safeParse(password)
  if (!parsedPassword.success) {
    throw new Error(parsedPassword.error.issues[0]?.message ?? 'Administrator password is invalid.')
  }
  const parsed = registerSchema.safeParse({
    firstName,
    middleName,
    lastName,
    email,
    password: parsedPassword.data,
    contactNumber,
    role: 'customer',
  })
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Administrator details are invalid.')
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12)
  const result = await pool.query(
    `INSERT INTO users (
       user_id, first_name, middle_name, last_name, email, password_hash, contact_number, role
     )
     VALUES ($1, $2, NULLIF($3, ''), $4, LOWER($5), $6, $7, 'admin')
     RETURNING user_id, email`,
    [
      randomUUID(),
      parsed.data.firstName,
      parsed.data.middleName,
      parsed.data.lastName,
      parsed.data.email,
      passwordHash,
      parsed.data.contactNumber,
    ],
  )
  console.log(`Administrator created: ${result.rows[0].email}`)
}

createAdministrator()
  .catch((error: unknown) => {
    console.error('Could not create administrator:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => pool.end())
