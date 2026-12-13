export type UserName = {
  firstName: string
  middleName: string | null
  lastName: string
}

export function getUserDisplayName(user: UserName) {
  return [user.firstName, user.middleName, user.lastName].filter((part) => part?.trim()).join(' ')
}
