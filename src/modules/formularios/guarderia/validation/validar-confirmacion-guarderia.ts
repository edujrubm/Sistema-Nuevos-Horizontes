import { ForbiddenException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { ErrorApi } from "../../../../common/errors/error-api";

export async function validarConfirmacionGuarderia(
  manager: EntityManager,
  id: string,
  actorId: string,
  detalle: Record<string, unknown>,
) {
  const [contexto] = await manager.query(
    `SELECT nullif(btrim(n.nombre),'') IS NOT NULL AND n.fecha_nac IS NOT NULL AS identidad,
            n.fecha_nac::text AS nacimiento,
            nullif(btrim(r.direccion_actual),'') IS NOT NULL AS direccion,
            EXISTS (SELECT 1 FROM new_horizons.ficha_atencion fi
                    WHERE fi.expediente_id=e.id_expediente AND fi.tipo='INICIAL' AND fi.estado='CONFIRMADA') AS "fichaMadre",
            nullif(btrim(b.nombre),'') IS NOT NULL AND b.estado_civil_id IS NOT NULL
              AND b.ocupacion_id IS NOT NULL AND nullif(btrim(r.direccion_actual),'') IS NOT NULL
              AND nullif(btrim(r.num_celular),'') IS NOT NULL AND EXISTS (
                SELECT 1 FROM new_horizons.v_documentos_beneficiaria_priorizados d
                WHERE d.beneficiaria_id=b.id_beneficiaria AND d.tipo_documento='DPI_CUI'
                  AND nullif(btrim(d.numero),'') IS NOT NULL
              ) AS madre,
            EXISTS (
              SELECT 1 FROM new_horizons.padre_nino p
              JOIN new_horizons.persona_relacionada pr ON pr.id=p.persona_id
              WHERE p.nino_id=n.nino_id AND nullif(btrim(pr.nombre),'') IS NOT NULL
                AND nullif(btrim(pr.cui),'') IS NOT NULL AND nullif(btrim(pr.telefono),'') IS NOT NULL
                AND nullif(btrim(pr.direccion),'') IS NOT NULL
            ) AS padre,
            EXISTS (
              SELECT 1 FROM new_horizons.guarderia_responsable g
              WHERE g.formulario_id=f.id
                AND lower(btrim(g.nombre)) NOT IN ('', 'no aplica', 'no disponible')
                AND lower(btrim(g.cui)) NOT IN ('', 'no aplica', 'no disponible')
                AND lower(btrim(g.relacion)) NOT IN ('', 'no aplica', 'no disponible')
                AND lower(btrim(g.telefono)) NOT IN ('', 'no aplica', 'no disponible')
            ) AS responsable
     FROM new_horizons.formulario_area f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     JOIN new_horizons.nino n ON n.nino_id=f.nino_id AND n.expediente_id=e.id_expediente AND n.activo
     JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
     JOIN new_horizons.usuario u ON u.id_usuario=$2::bigint AND u.activo
     LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     WHERE f.id=$1::bigint AND EXISTS (
       SELECT 1 FROM new_horizons.asignacion_expediente a
       JOIN new_horizons.derivacion_area d ON d.expediente_id=a.expediente_id
         AND d.area_destino_id=a.area_id AND d.tipo_destino='INTERNA'
         AND d.fecha_derivacion<=CURRENT_TIMESTAMP
       WHERE a.expediente_id=e.id_expediente AND a.area_id=t.area_id
         AND a.empleado_id=u.id_empleado AND a.fecha_inicio<=CURRENT_TIMESTAMP
         AND (a.fecha_fin IS NULL OR a.fecha_fin>CURRENT_TIMESTAMP)
     ) FOR SHARE OF n`,
    [id, actorId],
  );
  if (!contexto) throw new ForbiddenException("Se requiere un niño activo y un expediente referido y asignado a Guardería.");

  const presente = (valor: unknown) => typeof valor === "string" && valor.trim().length > 0;
  const excepcion = (valor: unknown) => valor === "No aplica" || valor === "No disponible";
  const campos = ["numeroFicha", "fechaIngreso", "situacionSocioeconomica", "condicionVivienda", "observaciones"];
  const errores = campos.filter(campo => !presente(detalle[campo])).map(campo => ({
    campo: `detalle.${campo}`, mensaje: "Completa este campo antes de confirmar.",
  }));
  const exigir = (cumple: boolean, campo: string, mensaje: string) => {
    if (!cumple) errores.push({ campo, mensaje });
  };
  exigir(Boolean(detalle.etniaId), "detalle.etniaId", "Selecciona la etnia.");
  exigir(contexto.identidad, "ninoId", "Completa el nombre y la fecha de nacimiento del niño.");
  exigir(typeof detalle.fechaIngreso === "string" && detalle.fechaIngreso >= contexto.nacimiento,
    "detalle.fechaIngreso", "La fecha de ingreso no puede ser anterior al nacimiento." );
  exigir(contexto.direccion, "ninoId", "Completa la dirección del expediente.");
  exigir(contexto.responsable, "responsables", "Registra un responsable con nombre, DPI, parentesco y teléfono.");
  exigir((contexto.fichaMadre && contexto.madre) || excepcion(detalle.excepcionDatosMadre),
    "detalle.excepcionDatosMadre", "Completa los datos de la madre o indica la excepción.");
  exigir(contexto.padre || excepcion(detalle.excepcionDatosPadre),
    "detalle.excepcionDatosPadre", "Completa los datos del padre o indica la excepción.");
  exigir(Boolean(detalle.escolaridadId && presente(detalle.lugarEstudio) && presente(detalle.telefonoEscuela))
      || excepcion(detalle.excepcionEscolaridad),
    "detalle.excepcionEscolaridad", "Completa los datos escolares o indica la excepción.");
  exigir(typeof detalle.padeceEnfermedad === "boolean",
    "detalle.padeceEnfermedad", "Indica si padece enfermedad.");
  if (detalle.padeceEnfermedad === true) {
    exigir(presente(detalle.enfermedadDetalle), "detalle.enfermedadDetalle", "Especifica la enfermedad o su disponibilidad.");
    exigir(presente(detalle.tratamiento), "detalle.tratamiento", "Especifica el tratamiento o indica que no aplica.");
  }
  if (errores.length) throw new ErrorApi("DATOS_INVALIDOS", errores);
}
