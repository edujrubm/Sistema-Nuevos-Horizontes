import { leerFixtureCoordinacion } from "./fixture-coordinacion.mjs";

const LISTADO = "/api/v1/beneficiarias/{id}/formularios-area";
const DETALLE = "/api/v1/formularios-area/{id}";
const SELECTOR = "/api/v1/guarderia/beneficiarias/{id}/hijos";
const HISTORIAL = "/api/v1/guarderia/hijos/{id}/fichas";

const AREAS = {
  medicina: {
    rol: "coordinador_medicina",
    tipos: ["MEDICINA_MUJER", "MEDICINA_ADOLESCENTE", "MEDICINA_NINEZ"],
  },
  psicologia: {
    rol: "coordinador_psicologia",
    tipos: ["PSICOLOGIA_MUJER", "PSICOLOGIA_NINEZ"],
  },
  legal: { rol: "coordinador_legal", tipos: ["LEGAL", "REFERENCIA_LEGAL"] },
  trabajo_social: { rol: "coordinador_trabajo_social", tipos: ["SOCIAL"] },
  guarderia: { rol: "coordinador_guarderia", tipos: ["GUARDERIA"] },
};

function idsCoinciden(datos, esperadas) {
  return (
    Array.isArray(datos) &&
    datos.length === esperadas.length &&
    datos.every(
      (fila, i) =>
        fila.id === esperadas[i].id &&
        fila.tipo === esperadas[i].tipo &&
        fila.capturadoPor === esperadas[i].autor &&
        fila.estado === "CONFIRMADO",
    )
  );
}

function casoDetalle(caso, rol, ficha, motivoOmision, permitida = false) {
  return {
    caso,
    ruta: DETALLE,
    rol,
    estado: permitida ? 200 : 404,
    codigo: permitida ? undefined : "REGISTRO_NO_ENCONTRADO",
    id: () => ficha?.id,
    omitir: ficha ? undefined : motivoOmision,
    comprobar: permitida
      ? ({ datos }) => idsCoinciden([datos?.data].filter(Boolean), [ficha])
      : undefined,
  };
}

function pasosTipo(tipo, rol, rolAjeno, registros, beneficiariaId) {
  const filas = registros.filter(
    (fila) => fila.beneficiariaId === beneficiariaId,
  );
  const confirmadas = filas.filter(
    (fila) => fila.tipo === tipo && fila.estado === "CONFIRMADO",
  );
  const primera = confirmadas[0];
  const segundaAutoria = confirmadas.find(
    (fila) => fila.autor !== primera.autor,
  );
  const sinAsignacion = registros.find(
    (fila) =>
      fila.tipo === tipo && fila.estado === "CONFIRMADO" && !fila.asignada,
  );
  const borradorAjeno = filas.find(
    (fila) =>
      fila.tipo === tipo &&
      fila.estado === "BORRADOR" &&
      fila.autor !== fila.coordinacionId,
  );
  const propios = filas.filter(
    (fila) =>
      fila.tipo === tipo &&
      fila.estado === "BORRADOR" &&
      fila.autor === fila.coordinacionId,
  );
  const consulta = "?tipo=" + tipo;
  const motivo =
    "Falta una ficha confirmada de este tipo en la semilla sintética.";
  const listado = {
    ruta: LISTADO,
    rol,
    estado: 200,
    id: () => beneficiariaId,
  };
  const pasosPaginados = confirmadas.map((ficha, indice) => ({
    ...listado,
    caso: tipo + " listado página " + (indice + 1),
    consulta:
      consulta +
      "&limite=1" +
      (indice ? "&cursor=" + confirmadas[indice - 1].id : ""),
    comprobar: ({ datos }) => {
      const hayMas = indice + 1 < confirmadas.length;
      return (
        idsCoinciden(datos?.data, [ficha]) &&
        datos.page?.hasMore === hayMas &&
        datos.page?.nextCursor === (hayMas ? ficha.id : null)
      );
    },
  }));

  return [
    ...(!primera || propios.length
      ? [
          {
            ...listado,
            caso: tipo + " lista confirmadas",
            omitir: propios.length
              ? "El caso contiene un borrador propio visible con su política independiente. Selecciona un caso sin borrador propio para contrastar páginas de confirmadas."
              : motivo,
          },
        ]
      : pasosPaginados),
    ...(primera && confirmadas.length < 2 && propios.length === 0
      ? [
          {
            ...listado,
            caso: tipo + " navegación de otra página",
            omitir:
              "Falta otra ficha confirmada del mismo tipo para probar el cursor.",
          },
        ]
      : []),
    casoDetalle(tipo + " detalle confirmado", rol, primera, motivo, true),
    casoDetalle(
      tipo + " segunda autoría",
      rol,
      segundaAutoria,
      "Falta una segunda ficha confirmada capturada por otra cuenta.",
      true,
    ),
    casoDetalle(
      tipo + " confirmada sin asignación",
      rol,
      sinAsignacion,
      "Falta una ficha confirmada en un expediente sin asignación vigente a Coordinación.",
      true,
    ),
    {
      ...listado,
      caso: tipo + " listado para Coordinación de otra área",
      rol: rolAjeno,
      consulta,
      omitir: primera ? undefined : motivo,
      comprobar: ({ datos }) =>
        Array.isArray(datos?.data) &&
        datos.data.length === 0 &&
        datos.page?.hasMore === false &&
        datos.page?.nextCursor === null,
    },
    casoDetalle(
      tipo + " detalle para Coordinación de otra área",
      rolAjeno,
      primera,
      motivo,
    ),
    casoDetalle(
      tipo + " borrador de otra cuenta",
      rol,
      borradorAjeno,
      "Falta un borrador de otra cuenta para este tipo.",
    ),
  ];
}

export const ESCENARIOS_COORDINACION = {
  coordinacion_fichas: {
    descripcion:
      "D-24 por tipo del área, con comprobaciones independientes de autoría, asignación, paginación y ámbito.",
    variantes: ["todas", ...Object.keys(AREAS)],
    operaciones: [{ ruta: LISTADO }, { ruta: DETALLE }],
    async preparar(laboratorio, variante) {
      const areas = variante === "todas" ? Object.keys(AREAS) : [variante];
      const pasos = [];
      for (const area of areas) {
        const { rol, tipos } = AREAS[area];
        const rolAjeno =
          area === "medicina" ? AREAS.psicologia.rol : AREAS.medicina.rol;
        const filas = await leerFixtureCoordinacion(
          laboratorio,
          rol,
          area === "guarderia",
        );
        for (const tipo of tipos) {
          pasos.push(
            ...pasosTipo(
              tipo,
              rol,
              rolAjeno,
              filas,
              laboratorio.beneficiariaId,
            ),
          );
        }
      }
      return pasos;
    },
  },
  guarderia_historial: {
    descripcion:
      "Compara el historial de Guardería con y sin asignación, y el acceso fuera del área.",
    operaciones: [{ ruta: SELECTOR }, { ruta: HISTORIAL }],
    async preparar(laboratorio) {
      const rol = AREAS.guarderia.rol;
      const filas = (
        await leerFixtureCoordinacion(laboratorio, rol, true)
      ).filter(
        (fila) =>
          fila.tipo === "GUARDERIA" &&
          fila.estado === "CONFIRMADO" &&
          fila.ninoId,
      );
      const ficha = filas.find(
        ({ beneficiariaId }) => beneficiariaId === laboratorio.beneficiariaId,
      );
      const control = filas.find(
        ({ beneficiariaId, asignada }) =>
          beneficiariaId !== laboratorio.beneficiariaId && !asignada,
      );
      const motivo = ficha
        ? undefined
        : "Falta una ficha confirmada de Guardería con niño en la semilla.";
      const historial = filas.filter((fila) => fila.ninoId === ficha?.ninoId);
      const motivoControl = control
        ? undefined
        : "Falta el expediente sintético de Guardería sin asignación de la semilla 006.";
      return [
        {
          caso: "selector con historial confirmado",
          ruta: SELECTOR,
          rol,
          estado: 200,
          id: () => laboratorio.beneficiariaId,
          omitir: motivo,
          comprobar: ({ datos }) =>
            datos?.datos?.some(
              (nino) =>
                nino.ninoId === ficha.ninoId &&
                typeof nino.puedeInscribir === "boolean" &&
                (ficha.asignada || !nino.puedeInscribir),
            ),
        },
        {
          caso: "historial de Guardería visible para Coordinación",
          ruta: HISTORIAL,
          rol,
          estado: 200,
          id: () => ficha?.ninoId,
          omitir: motivo,
          comprobar: ({ datos }) =>
            datos?.total === historial.length &&
            Array.isArray(datos.datos) &&
            idsCoinciden(
              [...datos.datos].sort((a, b) =>
                BigInt(a.id) < BigInt(b.id) ? -1 : 1,
              ),
              historial,
            ),
        },
        {
          caso: "historial de Guardería fuera del área",
          ruta: HISTORIAL,
          rol: AREAS.legal.rol,
          estado: 404,
          codigo: "REGISTRO_NO_ENCONTRADO",
          id: () => ficha?.ninoId,
          omitir: motivo,
        },
        {
          caso: "selector sin asignación conserva el historial sin permitir inscripción",
          ruta: SELECTOR,
          rol,
          estado: 200,
          id: () => control?.beneficiariaId,
          omitir: motivoControl,
          comprobar: ({ datos }) =>
            datos?.datos?.some(
              (nino) =>
                nino.ninoId === control.ninoId &&
                nino.inscrito === true &&
                nino.puedeInscribir === false,
            ),
        },
        {
          caso: "historial confirmado visible en el expediente sin asignación",
          ruta: HISTORIAL,
          rol,
          estado: 200,
          id: () => control?.ninoId,
          omitir: motivoControl,
          comprobar: ({ datos }) =>
            datos?.total === 1 && idsCoinciden(datos.datos, [control]),
        },
      ];
    },
  },
};
