export interface Permission { accion: string; recurso: string }

/** Consulta exacta de capacidades del servidor; el ámbito sigue validándose en la API. */
export function hasPermission(permissions: readonly Permission[], action: string, resource: string): boolean {
  return permissions.some((permission) => permission.accion === action && permission.recurso === resource);
}
