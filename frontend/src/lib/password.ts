export const isValidPassword = (value: string) => value.length >= 8 && value.length <= 64
export const passwordRequirement = 'Use 8 to 64 characters. Letters, numbers, and symbols are all allowed.'
