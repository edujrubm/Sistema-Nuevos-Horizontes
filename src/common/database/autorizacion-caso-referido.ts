/** SQL compartido. Los llamadores enlazan el usuario y correlacionan el expediente persistido. */
export const ROLES_VIGENTES_CASO_SQL = `
  SELECT e.rol_id, r.id_area, u.id_empleado
  FROM new_horizons.usuario u
  JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
  JOIN new_horizons.rol r ON r.id_rol=e.rol_id
  WHERE u.id_usuario=:actorId AND u.activo
  UNION
  SELECT a.rol_id, a.area_id, u.id_empleado
  FROM new_horizons.usuario_rol_asignacion a
  JOIN new_horizons.usuario u ON u.id_usuario=a.usuario_id AND u.activo
  JOIN new_horizons.rol r ON r.id_rol=a.rol_id AND r.id_area IS NOT DISTINCT FROM a.area_id
  WHERE a.usuario_id=:actorId AND a.revocado_en IS NULL
    AND a.vigente_desde<=CURRENT_TIMESTAMP
    AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
`;

/** La referencia y la asignación deben corresponder al área del rol que concede acceso. */
export const CASO_REFERIDO_Y_ASIGNADO_SQL = `EXISTS (
  SELECT 1 FROM new_horizons.asignacion_expediente ae
  JOIN new_horizons.derivacion_area d ON d.expediente_id=ae.expediente_id
    AND d.area_destino_id=ae.area_id AND d.tipo_destino='INTERNA'
    AND d.fecha_derivacion<=CURRENT_TIMESTAMP
  WHERE ae.expediente_id=expediente.id_expediente
    AND ae.empleado_id=roles.id_empleado AND ae.area_id=roles.id_area
    AND ae.fecha_inicio<=CURRENT_TIMESTAMP
    AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
)`;
