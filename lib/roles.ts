export type Role = "CUSTOMER" | "SUPPORT" | "FINANCE" | "ADMIN" | "SUPER_ADMIN";

/** Strength order, used to label a user's main role. */
export const ROLE_RANK: Record<Role, number> = {
  CUSTOMER: 1,
  SUPPORT: 2,
  FINANCE: 3,
  ADMIN: 4,
  SUPER_ADMIN: 5,
};

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Customer",
  SUPPORT: "Support",
  FINANCE: "Finance",
  ADMIN: "Admin",
  SUPER_ADMIN: "Super admin",
};

/** Every role a user holds. Old sessions only carry `role`. */
export function userRoles(user?: { role?: string; roles?: string[] } | null): Role[] {
  if (!user) return [];
  if (user.roles?.length) return user.roles as Role[];
  return user.role ? [user.role as Role] : [];
}

export function hasRole(
  user: { role?: string; roles?: string[] } | null | undefined,
  role: Role,
): boolean {
  return userRoles(user).includes(role);
}

export function hasAnyRole(
  user: { role?: string; roles?: string[] } | null | undefined,
  roles: Role[],
): boolean {
  return userRoles(user).some((role) => roles.includes(role));
}

/** Support staff, admins and super admins manage tickets. They do not send customer requests. */
export function canManageSupport(
  user: { role?: string; roles?: string[] } | null | undefined,
): boolean {
  return hasAnyRole(user, ["SUPPORT", "ADMIN", "SUPER_ADMIN"]);
}
