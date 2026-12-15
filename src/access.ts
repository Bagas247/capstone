import type { Access, FieldAccess, PayloadRequest } from 'payload'

export type Peran = 'developer' | 'admin' | 'customer'

type UserLike = { roles?: (Peran | string)[] | null } | null | undefined

export const punyaPeran = (user: UserLike, ...peran: Peran[]): boolean =>
  !!user?.roles?.some((r) => peran.includes(r as Peran))

export const isStaf = (user: UserLike) => punyaPeran(user, 'admin', 'developer')
export const isDeveloper = (user: UserLike) => punyaPeran(user, 'developer')

/** Admin & developer */
export const stafSaja: Access = ({ req }) => isStaf(req.user)
/** Hanya developer */
export const developerSaja: Access = ({ req }) => isDeveloper(req.user)
export const publik: Access = () => true

export const stafAtauDiriSendiri: Access = ({ req }) => {
  if (!req.user) return false
  if (isStaf(req.user)) return true
  return { id: { equals: req.user.id } }
}

export const developerAtauDiriSendiri: Access = ({ req }) => {
  if (!req.user) return false
  if (isDeveloper(req.user)) return true
  return { id: { equals: req.user.id } }
}

export const fieldDeveloperSaja: FieldAccess = ({ req }) => isDeveloper(req.user)

export const userDari = (req: PayloadRequest) => req.user
