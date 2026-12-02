import type { AccountRole } from './AuthContext'

export function getRoleHomePath(role: AccountRole): string {
  return role === 'admin' ? '/admin/dashboard' : '/musicians'
}

export function getPostLoginPath(role: AccountRole, requestedPath?: string): string {
  if (!requestedPath?.startsWith('/') || requestedPath.startsWith('//')) {
    return getRoleHomePath(role)
  }

  const pathname = requestedPath.split(/[?#]/, 1)[0]
  if ((pathname === '/admin' || pathname.startsWith('/admin/')) && role !== 'admin') {
    return getRoleHomePath(role)
  }
  if ((pathname === '/musician' || pathname.startsWith('/musician/')) && role !== 'musician') {
    return getRoleHomePath(role)
  }
  return requestedPath
}
