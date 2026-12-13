import { createContext } from 'react'

export type AccountRole = 'admin' | 'customer' | 'musician'
export type User = {
  id: string
  firstName: string
  middleName: string | null
  lastName: string
  email: string
  contactNumber: string | null
  role: AccountRole
  accountStatus: 'active' | 'inactive'
  profileImageUrl: string | null
}

export type UserProfileInput = {
  firstName: string
  middleName: string
  lastName: string
  contactNumber: string | null
}

export type AuthContextValue = {
  user: User | null
  loading: boolean
  sessionError: string
  login: (email: string, password: string, rememberMe: boolean) => Promise<User>
  register: (input: {
    firstName: string
    middleName: string
    lastName: string
    email: string
    password: string
    contactNumber: string | null
    role: 'customer' | 'musician'
  }) => Promise<User>
  updateProfile: (input: UserProfileInput) => Promise<User>
  updateProfileImage: (profileImageUrl: string) => void
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
