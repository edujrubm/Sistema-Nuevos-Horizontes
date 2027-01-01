import { SetMetadata } from "@nestjs/common";

export const REQUIERE_PERMISO_KEY = "requiere_permiso";

export interface PermisoRequerido {
  permiso: string;
  recurso: string;
  permisoAlternativo?: string;
}

/** Cuando se declara una alternativa, cualquiera de las dos acciones autoriza el mismo recurso. */
export const RequierePermiso = (permiso: string, recurso: string, permisoAlternativo?: string) =>
  SetMetadata(REQUIERE_PERMISO_KEY, {
    permiso,
    recurso,
    ...(permisoAlternativo ? { permisoAlternativo } : {}),
  } satisfies PermisoRequerido);
