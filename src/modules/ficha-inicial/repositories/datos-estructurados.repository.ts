import { EntityManager } from "typeorm";
import {
  normalizarNarrativasFicha,
  validarContenidoNarrativo,
} from "../narrativas-ficha";
import { resolverDemografiaFicha } from "./demografia-ficha.repository";
import { guardarRiesgoFicha } from "./riesgo-ficha.repository";
import {
  guardarIdentificacionCatalogada,
  guardarCategoriasFicha,
} from "./identificacion-categorias.repository";
import {
  guardarAgresor,
  guardarReferencias,
} from "./agresores-referencias.repository";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { DocumentoIdentificacionEntity } from "../../beneficiarias/entities/documento-identificacion.entity";
import { DocumentosIdentificacionRepository } from "../../beneficiarias/repositories/documentos-identificacion.repository";
import { guardarMotivoConsulta } from "./motivo-consulta.repository";
import { guardarRelacionesSociales } from "./relaciones-sociales.repository";
import { guardarSeleccionesFicha } from "./selecciones-ficha.repository";

/** Aplica los datos estructurados usando el manager de la página transaccional. */
export async function aplicarDatosEstructurados(
  manager: EntityManager,
  ficha: FichaInicialEntity,
  pagina: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  const resultado = normalizarNarrativasFicha(secciones);
  for (const [seccion, campos] of Object.entries({
    "datos-generales": ["estudiaActualmente", "alfabetismo"],
    salud: ["enfermedadPermanente"],
  })) {
    const contenido = resultado[seccion];
    if (!contenido) continue;
    for (const campo of campos) {
      if (!(campo in contenido)) continue;
      const valor = contenido[campo];
      if (valor === "SI" || valor === "true" || valor === true)
        contenido[campo] = true;
      else if (valor === "NO" || valor === "false" || valor === false)
        contenido[campo] = false;
      else
        throw new ErrorPublicoException(
          400,
          "DATOS_INVALIDOS",
          "Selecciona Sí o No.",
          [
            {
              campo: `${seccion}.${campo}`,
              mensaje: "Envía SI, NO, true o false.",
            },
          ],
        );
    }
  }
  const [expediente] = await manager.query<Array<{ beneficiariaId: string }>>(
    `SELECT beneficiaria_id::text AS "beneficiariaId" FROM new_horizons.expediente WHERE id_expediente=$1::bigint`,
    [ficha.expedienteId],
  );
  if (!expediente) return resultado;
  const beneficiariaId = expediente.beneficiariaId;
  if (pagina === "identificacion" && resultado.identificacion)
    await guardarIdentificacionCatalogada(
      manager,
      ficha.id,
      beneficiariaId,
      resultado.identificacion,
    );
  if (pagina === "familia" && resultado.agresores)
    await guardarAgresor(manager, ficha.id, resultado.agresores);
  if (pagina === "referencias")
    await guardarReferencias(manager, ficha.id, resultado);
  await guardarRelacionesSociales(manager, ficha.id, resultado);
  await guardarSeleccionesFicha(manager, ficha.id, resultado);
  if (pagina === "riesgo" && resultado["situaciones-riesgo"])
    await guardarRiesgoFicha(
      manager,
      ficha.id,
      resultado["situaciones-riesgo"],
    );

  if (
    pagina === "violencia" &&
    resultado["motivo-consulta"] &&
    "seleccion" in resultado["motivo-consulta"]
  ) {
    const { seleccion, otroMotivo, ...resto } = resultado["motivo-consulta"];
    await guardarMotivoConsulta(manager, ficha.id, seleccion, otroMotivo);
    resultado["motivo-consulta"] = resto;
  }

  if (pagina === "identificacion") {
    const contenido = resultado.identificacion ?? {};
    const {
      nombreCompleto,
      cui,
      fechaNacimiento,
      paisEmisionId,
      paisOrigenId,
      departamentoOrigenId,
      municipioOrigenId,
      tipoDocumento,
      documentoAlternativo,
      otroTipoDocumento,
      ...exclusivo
    } = contenido;
    await manager.query(
      `UPDATE new_horizons.beneficiaria SET nombre=COALESCE($2,nombre),fecha_nac=COALESCE($3::date,fecha_nac),pais_origen_id=COALESCE($4::bigint,pais_origen_id),departamento_origen_id=COALESCE($5::bigint,departamento_origen_id),municipio_origen_id=COALESCE($6::bigint,municipio_origen_id) WHERE id_beneficiaria=$1::bigint`,
      [
        beneficiariaId,
        nombreCompleto ?? null,
        fechaNacimiento ?? null,
        paisOrigenId ?? null,
        departamentoOrigenId ?? null,
        municipioOrigenId ?? null,
      ],
    );
    const documentos = new DocumentosIdentificacionRepository();
    if (typeof cui === "string" && cui.trim()) {
      const repository = manager.getRepository(DocumentoIdentificacionEntity);
      const dpi = await repository.findOne({
        where: { beneficiariaId, tipoDocumento: "DPI_CUI" },
        lock: { mode: "pessimistic_write" },
      });
      if (dpi) {
        dpi.numero = cui.trim();
        if (paisEmisionId !== undefined)
          dpi.paisEmisorId = paisEmisionId as string | null;
        await repository.save(dpi);
      } else
        await documentos.registrar(manager, {
          beneficiariaId,
          tipoDocumento: "DPI_CUI",
          numero: cui,
          paisEmisorId: paisEmisionId as string | undefined,
        });
    } else if (
      (tipoDocumento === "PASAPORTE" || tipoDocumento === "OTRO") &&
      typeof documentoAlternativo === "string"
    ) {
      await documentos.registrar(manager, {
        beneficiariaId,
        tipoDocumento,
        numero: documentoAlternativo,
        paisEmisorId: paisEmisionId as string | undefined,
        otroTipoDocumento: otroTipoDocumento as string | undefined,
      });
    }
    await manager.query(
      `UPDATE new_horizons.ficha_atencion_foto_demografica SET
        nombre_atencion=COALESCE($2,nombre_atencion),fecha_nacimiento=COALESCE($3::date,fecha_nacimiento),
        pais_origen_id=COALESCE($4::bigint,pais_origen_id),
        departamento_origen_id=COALESCE($5::bigint,departamento_origen_id),
        municipio_origen_id=COALESCE($6::bigint,municipio_origen_id),
        tipo_documento_atencion=COALESCE($7,tipo_documento_atencion),
        documento_identificacion_atencion=COALESCE($8,documento_identificacion_atencion),
        otro_tipo_documento_atencion=CASE WHEN $7='OTRO' THEN $9 WHEN $7 IS NOT NULL THEN NULL ELSE otro_tipo_documento_atencion END
       WHERE ficha_atencion_id=$1::bigint`,
      [
        ficha.id,
        nombreCompleto ?? null,
        fechaNacimiento ?? null,
        paisOrigenId ?? null,
        departamentoOrigenId ?? null,
        municipioOrigenId ?? null,
        typeof cui === "string" && cui.trim()
          ? "DPI_CUI"
          : ["PASAPORTE", "OTRO"].includes(String(tipoDocumento))
            ? tipoDocumento
            : null,
        typeof cui === "string" && cui.trim()
          ? cui.trim()
          : (documentoAlternativo ?? null),
        otroTipoDocumento ?? null,
      ],
    );
    resultado.identificacion = exclusivo;
  }

  if (pagina === "referencias" && resultado["apoyo-recibido"]) {
    const { recibioApoyo, lugar, tipo, fecha, traeDenuncia, ...resto } =
      resultado["apoyo-recibido"];
    const booleano = (valor: unknown) =>
      valor === "SI" || valor === true
        ? true
        : valor === "NO" || valor === false
          ? false
          : null;
    if (recibioApoyo !== undefined)
      await manager.query(
        `UPDATE new_horizons.ficha_atencion SET recibio_apoyo_previo=$2 WHERE id_ficha_atencion=$1::bigint`,
        [ficha.id, booleano(recibioApoyo)],
      );
    if ([lugar, tipo, fecha, traeDenuncia].some((valor) => valor !== undefined))
      await manager.query(
        `INSERT INTO new_horizons.apoyo_previo_ficha(ficha_atencion_id,lugar,tipo_apoyo,fecha_inicio,trae_denuncia)
       VALUES($1::bigint,$2,$3,$4::date,$5)
       ON CONFLICT (ficha_atencion_id) DO UPDATE SET
         lugar=COALESCE(EXCLUDED.lugar,apoyo_previo_ficha.lugar),
         tipo_apoyo=COALESCE(EXCLUDED.tipo_apoyo,apoyo_previo_ficha.tipo_apoyo),
         fecha_inicio=COALESCE(EXCLUDED.fecha_inicio,apoyo_previo_ficha.fecha_inicio),
         trae_denuncia=COALESCE(EXCLUDED.trae_denuncia,apoyo_previo_ficha.trae_denuncia)`,
        [
          ficha.id,
          lugar ?? null,
          tipo ?? null,
          fecha ?? null,
          booleano(traeDenuncia),
        ],
      );
    resultado["apoyo-recibido"] = resto;
  }

  if (pagina === "riesgo" && resultado["situaciones-riesgo"]) {
    const contenido = resultado["situaciones-riesgo"];
    const {
      agredeOtrosFamiliares,
      familiaresAgredidos,
      formaAgresionFamiliares,
      ...resto
    } = contenido;
    if (
      agredeOtrosFamiliares !== undefined ||
      familiaresAgredidos !== undefined ||
      formaAgresionFamiliares !== undefined
    ) {
      // Los datos de familiares pertenecen a la cabecera auditada, no al JSON.
      await manager.query(
        `UPDATE new_horizons.ficha_atencion SET
           agrede_otros_familiares=CASE WHEN $2::text='SI' THEN true WHEN $2::text='NO' THEN false ELSE agrede_otros_familiares END,
           familiares_agredidos=COALESCE($3,familiares_agredidos),
           forma_agresion_familiares=COALESCE($4,forma_agresion_familiares)
         WHERE id_ficha_atencion=$1::bigint`,
        [
          ficha.id,
          agredeOtrosFamiliares ?? null,
          familiaresAgredidos ?? null,
          formaAgresionFamiliares ?? null,
        ],
      );
    }
    resultado["situaciones-riesgo"] = resto;
  }

  if (pagina === "residencia") {
    const contenido = resultado.residencia ?? {};
    const persona =
      typeof contenido.personaEnlace === "object"
        ? ((contenido.personaEnlace ?? {}) as Record<string, unknown>)
        : {};
    const {
      paisResidenciaId,
      departamentoResidenciaId,
      municipioResidenciaId,
      direccionActual,
      telefonoCasa,
      telefonoCelular,
      direccionAlternativa,
      areaResidencial,
      tienePersonaEnlace,
      personaEnlace,
      relacionPersonaEnlace,
      otraRelacionPersonaEnlace,
      telefonoPersonaEnlace,
      celularPersonaEnlace,
      ...exclusivo
    } = contenido;
    if (tienePersonaEnlace !== undefined && typeof tienePersonaEnlace !== "boolean")
      throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Indica si hay una persona enlace.", [
        { campo: "residencia.tienePersonaEnlace", mensaje: "Selecciona si hay una persona enlace." },
      ]);
    const retirarPersonaEnlace = tienePersonaEnlace === false;
    const [actual] = await manager.query<Array<{ id: string | null; relacion: string | null; otra: string | null }>>(
      `SELECT b.residencia_id::text AS id, r.relacion_persona_enlace AS relacion,
              r.otra_relacion_persona_enlace AS otra
       FROM new_horizons.beneficiaria b LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
       WHERE b.id_beneficiaria=$1::bigint`,
      [beneficiariaId],
    );
    const relacion = retirarPersonaEnlace ? null : persona.relacion ?? relacionPersonaEnlace;
    const otraRelacion = otraRelacionPersonaEnlace ?? actual?.otra;
    if (relacion === "Otro" && (typeof otraRelacion !== "string" || !otraRelacion.trim()))
      throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Especifica la otra relación.", [
        { campo: "residencia.otraRelacionPersonaEnlace", mensaje: "Describe la relación con la persona enlace." },
      ]);
    if (relacion && relacion !== actual?.relacion) {
      const [opcion] = await manager.query(
        "SELECT 1 FROM new_horizons.parentesco WHERE nombre=$1", [relacion],
      );
      if (!opcion)
        throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "La relación de la persona enlace no existe en el catálogo.", [
          { campo: "residencia.relacionPersonaEnlace", mensaje: "Selecciona una opción del catálogo." },
        ]);
    }
    let residenciaId = actual?.id;
    if (!residenciaId) {
      const [creada] = await manager.query<Array<{ id: string }>>(
        `INSERT INTO new_horizons.residencia DEFAULT VALUES RETURNING id_residencia::text AS id`,
      );
      residenciaId = creada.id;
      await manager.query(
        `UPDATE new_horizons.beneficiaria SET residencia_id=$2::bigint WHERE id_beneficiaria=$1::bigint`,
        [beneficiariaId, residenciaId],
      );
    }
    await manager.query(
      `UPDATE new_horizons.residencia SET
        direccion_actual=COALESCE($2,direccion_actual),
        num_celular=COALESCE($3,num_celular),
        direccion_alternativa=COALESCE($4,direccion_alternativa),
        persona_enlace=CASE WHEN $15::boolean THEN NULL ELSE COALESCE($5,persona_enlace) END,
        relacion_persona_enlace=CASE WHEN $15::boolean THEN NULL ELSE COALESCE($6,relacion_persona_enlace) END,
        urbano=COALESCE($7,urbano),
        pais_residencia_id=COALESCE($8::bigint,pais_residencia_id),
        departamento_residencia_id=CASE WHEN $8::bigint IS NOT NULL THEN $9::bigint ELSE COALESCE($9::bigint,departamento_residencia_id) END,
        municipio_residencia_id=CASE WHEN $8::bigint IS NOT NULL THEN $10::bigint ELSE COALESCE($10::bigint,municipio_residencia_id) END,
        telefono_casa=COALESCE($11,telefono_casa),
        telefono_persona_enlace=CASE WHEN $15::boolean THEN NULL ELSE COALESCE($12,telefono_persona_enlace) END,
        celular_persona_enlace=CASE WHEN $15::boolean THEN NULL ELSE COALESCE($13,celular_persona_enlace) END,
        otra_relacion_persona_enlace=CASE
          WHEN $15::boolean THEN NULL WHEN $6::text IS NULL THEN otra_relacion_persona_enlace ELSE $14
        END
       WHERE id_residencia=$1::bigint`,
      [
        residenciaId,
        direccionActual ?? null,
        telefonoCelular ?? null,
        direccionAlternativa ?? null,
        persona.nombreCompleto ?? (typeof personaEnlace === "string" ? personaEnlace : null),
        relacion ?? null,
        areaResidencial === "URBANA"
          ? true
          : areaResidencial === "RURAL"
            ? false
            : null,
        paisResidenciaId ?? null,
        departamentoResidenciaId ?? null,
        municipioResidenciaId ?? null,
        telefonoCasa ?? null,
        telefonoPersonaEnlace ?? null,
        celularPersonaEnlace ?? null,
        relacion === "Otro" && typeof otraRelacion === "string" ? otraRelacion.trim() : null,
        retirarPersonaEnlace,
      ],
    );
    // Copiar la ubicación normalizada de la residencia en la misma transacción.
    await guardarCategoriasFicha(manager, ficha.id, residenciaId, exclusivo);
    await manager.query(
      `UPDATE new_horizons.ficha_atencion_foto_demografica foto SET
        pais_residencia_id=r.pais_residencia_id,
        departamento_residencia_id=r.departamento_residencia_id,
        municipio_residencia_id=r.municipio_residencia_id
       FROM new_horizons.residencia r
       WHERE foto.ficha_atencion_id=$1::bigint AND r.id_residencia=$2::bigint`,
      [ficha.id, residenciaId],
    );
    resultado.residencia = exclusivo;
  }

  if (pagina === "datos-salud") {
    const datos = resultado["datos-generales"] ?? {};
    await resolverDemografiaFicha(manager, ficha.id, datos);
    const salud = resultado.salud ?? {};
    const {
      ocupacionId,
      estadoCivilId,
      nivelEstudioId,
      etniaId,
      otraEtnia,
      otroNivelEscolaridad,
      otraOcupacion,
      estudiaActualmente,
      alfabetismo,
      lugarTrabajoOEstudio,
      direccionTrabajoOEstudio,
      telefonoTrabajoOEstudio,
      contactoTrabajoOEstudio,
      personaContactoTrabajoOEstudio,
      cargoPersonaContacto,
      ...datosExclusivos
    } = datos;
    const {
      enGestacion,
      enfermedadPermanente,
      nombreEnfermedad,
      tipoTratamiento,
      otrosPadecimientos,
      ...saludExclusiva
    } = salud;
    if (enGestacion !== undefined) {
      if (!["GESTACION", "LACTANCIA", "NINGUNA"].includes(String(enGestacion)))
        throw new ErrorPublicoException(
          400,
          "DATOS_INVALIDOS",
          "La condición materna no es válida.",
        );
      await manager.query(
        `UPDATE new_horizons.ficha_atencion SET en_gestacion=$2, en_lactancia=$3 WHERE id_ficha_atencion=$1::bigint`,
        [ficha.id, enGestacion === "GESTACION", enGestacion === "LACTANCIA"],
      );
    }
    await manager.query(
      `UPDATE new_horizons.beneficiaria SET ocupacion_id=COALESCE($2::bigint,ocupacion_id),estado_civil_id=COALESCE($3::bigint,estado_civil_id),nivel_estudio_id=COALESCE($4::bigint,nivel_estudio_id),estudia_actualmente=COALESCE($5::boolean,estudia_actualmente),alfabetismo=COALESCE($6::boolean,alfabetismo),enfermedad_permanente=COALESCE($7::boolean,enfermedad_permanente),nombre_enfermedad=COALESCE($8,nombre_enfermedad),tipo_tratamiento=COALESCE($9,tipo_tratamiento),otros_padecimientos=COALESCE($10,otros_padecimientos) WHERE id_beneficiaria=$1::bigint`,
      [
        beneficiariaId,
        ocupacionId ?? null,
        estadoCivilId ?? null,
        nivelEstudioId ?? null,
        estudiaActualmente ?? null,
        typeof alfabetismo === "boolean" ? alfabetismo : null,
        typeof enfermedadPermanente === "boolean" ? enfermedadPermanente : null,
        nombreEnfermedad ?? null,
        tipoTratamiento ?? null,
        otrosPadecimientos ?? null,
      ],
    );
    await manager.query(
      `UPDATE new_horizons.ficha_atencion_foto_demografica SET
        estado_civil_id=COALESCE($2::bigint,estado_civil_id),
        nivel_estudio_id=COALESCE($3::bigint,nivel_estudio_id),
        ocupacion_id=COALESCE($4::bigint,ocupacion_id),
        etnia_id=COALESCE($5::bigint,etnia_id),
        alfabetismo=COALESCE($6::boolean,alfabetismo),
        etnia_otra=COALESCE($7,etnia_otra),
        nivel_estudio_otro=COALESCE($8,nivel_estudio_otro),
        ocupacion_otra=COALESCE($9,ocupacion_otra)
       WHERE ficha_atencion_id=$1::bigint`,
      [
        ficha.id,
        estadoCivilId ?? null,
        nivelEstudioId ?? null,
        ocupacionId ?? null,
        etniaId ?? null,
        typeof alfabetismo === "boolean" ? alfabetismo : null,
        otraEtnia ?? null,
        otroNivelEscolaridad ?? null,
        otraOcupacion ?? null,
      ],
    );
    if (
      [
        lugarTrabajoOEstudio,
        direccionTrabajoOEstudio,
        telefonoTrabajoOEstudio,
        contactoTrabajoOEstudio,
        personaContactoTrabajoOEstudio,
        cargoPersonaContacto,
      ].some((valor) => valor !== undefined)
    ) {
      const contacto = (contactoTrabajoOEstudio ?? {}) as Record<
        string,
        unknown
      >;
      const [actual] = await manager.query<Array<{ id: string | null }>>(
        `SELECT lugar_ocupacion_id::text AS id FROM new_horizons.beneficiaria WHERE id_beneficiaria=$1::bigint`,
        [beneficiariaId],
      );
      const valores = [
        lugarTrabajoOEstudio ?? null,
        direccionTrabajoOEstudio ?? null,
        telefonoTrabajoOEstudio ?? null,
        contacto.nombreCompleto ?? personaContactoTrabajoOEstudio ?? null,
        contacto.cargo ?? cargoPersonaContacto ?? null,
      ];
      if (actual?.id) {
        await manager.query(
          `UPDATE new_horizons.lugar_ocupacion SET nombre=COALESCE($2,nombre),direccion=COALESCE($3,direccion),telefono=COALESCE($4,telefono),persona_contacto=COALESCE($5,persona_contacto),cargo_persona_contacto=COALESCE($6,cargo_persona_contacto) WHERE lugar_ocupacion_id=$1::bigint`,
          [actual.id, ...valores],
        );
      } else {
        const [lugar] = await manager.query<Array<{ id: string }>>(
          `INSERT INTO new_horizons.lugar_ocupacion(nombre,direccion,telefono,persona_contacto,cargo_persona_contacto) VALUES($1,$2,$3,$4,$5) RETURNING lugar_ocupacion_id::text AS id`,
          valores,
        );
        await manager.query(
          `UPDATE new_horizons.beneficiaria SET lugar_ocupacion_id=$2::bigint WHERE id_beneficiaria=$1::bigint`,
          [beneficiariaId, lugar.id],
        );
      }
    }
    resultado["datos-generales"] = datosExclusivos;
    resultado.salud = saludExclusiva;
  }
  const seguimiento = resultado.seguimiento;
  if (seguimiento && ("accionesIniciales" in seguimiento || "otraAccionInicial" in seguimiento)) {
    const { accionesIniciales, otraAccionInicial } = seguimiento;
    const detalle = typeof otraAccionInicial === "string" ? otraAccionInicial.trim() : "";
    if (accionesIniciales != null && typeof accionesIniciales !== "string") {
      throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Selecciona la acción realizada.");
    }
    const codigos = accionesIniciales ? [accionesIniciales] : [];
    const catalogo = await manager.query<Array<{ codigo: string }>>(
      "SELECT codigo FROM new_horizons.tipo_accion_evolutiva WHERE activo AND codigo=ANY($1::text[])",
      [codigos],
    );
    const otra = codigos.includes("OTRA");
    if (catalogo.length !== codigos.filter(codigo => codigo !== "OTRA").length || (otra && !detalle)) {
      throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Revisa las acciones seleccionadas y especifica Otra cuando corresponda.");
    }
    await manager.query(
      "UPDATE new_horizons.ficha_atencion SET acciones_iniciales=$2::text[],otra_accion_inicial=$3 WHERE id_ficha_atencion=$1",
      [ficha.id, codigos, otra ? detalle : null],
    );
    delete seguimiento.accionesIniciales;
    delete seguimiento.otraAccionInicial;
  }
  validarContenidoNarrativo(resultado);
  return resultado;
}
