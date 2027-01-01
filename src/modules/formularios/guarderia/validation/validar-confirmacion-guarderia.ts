import { ForbiddenException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { ErrorApi } from "../../../../common/errors/error-api";

export async function validarConfirmacionGuarderia(manager: EntityManager, id: string) {
  const [contexto] = await manager.query<Array<{ identidad: boolean; fechaValida: boolean; responsable: boolean }>>(
    `SELECT nullif(btrim(n.nombre),'') IS NOT NULL AND n.fecha_nac IS NOT NULL AS identidad,
            (f.fecha_atencion AT TIME ZONE 'America/Guatemala')::date >= n.fecha_nac AS "fechaValida",
            EXISTS (
              SELECT 1 FROM new_horizons.guarderia_responsable g
              LEFT JOIN new_horizons.guarderia_responsable_documento_alterno d ON d.responsable_id=g.id
              WHERE g.formulario_id=f.id
                AND lower(btrim(g.nombre)) NOT IN ('', 'no aplica', 'no disponible')
                AND (g.cui ~ '^[0-9]{13}$' OR d.responsable_id IS NOT NULL)
                AND lower(btrim(g.relacion)) NOT IN ('', 'no aplica', 'no disponible')
                AND lower(btrim(g.telefono)) NOT IN ('', 'no aplica', 'no disponible')
            ) AS responsable
     FROM new_horizons.formulario_area f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id AND e.activo
     JOIN new_horizons.nino n ON n.nino_id=f.nino_id AND n.expediente_id=e.id_expediente AND n.activo
     WHERE f.id=$1::bigint AND f.tipo='GUARDERIA'
     FOR SHARE OF n`,
    [id],
  );
  if (!contexto) throw new ForbiddenException("Se requiere un niño activo vinculado al expediente.");
  const errores: { campo: string; mensaje: string }[] = [];
  if (!contexto.identidad) errores.push({ campo: "ninoId", mensaje: "Completa el nombre y la fecha de nacimiento del niño en el expediente." });
  if (contexto.identidad && !contexto.fechaValida) errores.push({ campo: "fechaAtencion", mensaje: "La fecha de atención no puede ser anterior al nacimiento." });
  if (!contexto.responsable) errores.push({ campo: "responsables", mensaje: "Registra una persona con nombre, documento, parentesco y teléfono." });
  if (errores.length) throw new ErrorApi("DATOS_INVALIDOS", errores);
}
