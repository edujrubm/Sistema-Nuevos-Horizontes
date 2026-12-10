import { createHash } from "node:crypto";
import { leerFixtureCoordinacion } from "./fixture-coordinacion.mjs";

const CATALOGOS = "/api/v1/catalogos";
const CASO_DOCUMENTOS = "/api/v1/beneficiarias/{id}/documentos";
const DOCUMENTO = "/api/v1/documentos/{id}";
const SOCIAL = "/api/v1/trabajo-social/beneficiarias/{id}/fichas";
const LEGAL = "/api/v1/legal/beneficiarias/{id}";
const REFERENCIA_LEGAL = "/api/v1/legal/referencias/{id}";
const DESTINOS_LEGAL = "/api/v1/legal/derivaciones-internas/destinos";

function catalogo(ruta, caso, comprobar) {
  return {
    ruta: CATALOGOS + ruta,
    caso,
    rol: "secretaria",
    estado: 200,
    comprobar,
  };
}

function lista(datos, comprobar) {
  return Array.isArray(datos) && datos.length > 0 && datos.every(comprobar);
}

const catalogos = [
  catalogo("/paises", "Guatemala figura en el catálogo", ({ datos }) =>
    datos?.data?.some(({ id, nombre }) => id === "1" && nombre === "Guatemala"),
  ),
  {
    ...catalogo(
      "/departamentos",
      "departamentos del país elegido",
      ({ datos }) =>
        lista(datos?.data, (departamento) => departamento.paisId === "1") &&
        datos.data.some(({ id }) => id === "22"),
    ),
    consulta: "?paisId=1",
  },
  {
    ...catalogo(
      "/municipios",
      "municipios del departamento elegido",
      ({ datos }) =>
        lista(datos?.data, (municipio) => municipio.departamentoId === "22") &&
        datos.data.some(({ id }) => id === "113"),
    ),
    consulta: "?departamentoId=22",
  },
  {
    ...catalogo("/{tipo}", "catálogo de etnias permitido", ({ datos }) =>
      lista(
        datos?.data,
        ({ id, nombre }) => /^\d+$/.test(id) && typeof nombre === "string",
      ),
    ),
    parametros: { tipo: "etnias" },
  },
  {
    ruta: CATALOGOS + "/{tipo}",
    parametros: { tipo: "tipo-sintetico-inexistente" },
    caso: "tipo de catálogo fuera de la lista",
    rol: "secretaria",
    estado: 404,
    codigo: "REGISTRO_NO_ENCONTRADO",
  },
  {
    ruta: CATALOGOS + "/paises",
    caso: "cuenta sin capacidad de alta",
    rol: "administrador_general",
    estado: 403,
    codigo: "ACCESO_DENEGADO",
  },
];

function lecturaPdf(rol) {
  return {
    ruta: DOCUMENTO + "/archivo",
    caso: "archivo PDF con la huella publicada en sus metadatos",
    rol,
    estado: 200,
    id: ({ documentoId, huellaDocumento }) =>
      huellaDocumento ? documentoId : undefined,
    comprobar: ({ tipo, bytes }, { huellaDocumento }) =>
      tipo.includes("application/pdf") &&
      bytes.subarray(0, 5).toString() === "%PDF-" &&
      createHash("sha256").update(bytes).digest("hex") === huellaDocumento,
  };
}

const documentos = [
  {
    ruta: CASO_DOCUMENTOS,
    caso: "Medicina lista el PDF de su área y caso",
    rol: "medico",
    estado: 200,
    id: ({ beneficiariaId }) => beneficiariaId,
    comprobar: ({ datos }, { documentoId }) =>
      datos?.datos?.some(({ id }) => id === documentoId) &&
      datos.total >= datos.datos.length,
  },
  {
    ruta: CASO_DOCUMENTOS,
    caso: "el PDF médico queda excluido del listado y total de Psicología",
    rol: "psicologo",
    estado: 200,
    id: ({ beneficiariaId }) => beneficiariaId,
    comprobar: ({ datos }) => datos?.total === 0 && datos.datos?.length === 0,
  },
  {
    ruta: CASO_DOCUMENTOS + "/contexto",
    caso: "contexto documental para Medicina",
    rol: "medico",
    estado: 200,
    id: ({ beneficiariaId }) => beneficiariaId,
    comprobar: ({ datos }) =>
      Array.isArray(datos?.formularios) &&
      typeof datos?.capacidades?.cargar === "boolean" &&
      typeof datos?.capacidades?.anular === "boolean",
  },
  {
    ruta: DOCUMENTO,
    caso: "metadatos del PDF sintético",
    rol: "medico",
    estado: 200,
    id: ({ documentoId }) => documentoId,
    comprobar: ({ datos }, contexto) => {
      if (
        datos?.id !== contexto.documentoId ||
        !/^[a-f0-9]{64}$/.test(datos?.sha256 ?? "")
      )
        return false;
      contexto.huellaDocumento = datos.sha256;
      return true;
    },
  },
  {
    ruta: DOCUMENTO + "/versiones",
    caso: "historial del documento",
    rol: "medico",
    estado: 200,
    id: ({ documentoId }) => documentoId,
    comprobar: ({ datos }, { documentoId }) =>
      datos?.datos?.some(({ id }) => id === documentoId) &&
      datos.total === datos.datos.length,
  },
  lecturaPdf("medico"),
  lecturaPdf("directora"),
  {
    ruta: DOCUMENTO + "/archivo",
    caso: "descarga denegada a Psicología",
    rol: "psicologo",
    estado: 403,
    codigo: "ACCESO_DENEGADO",
    id: ({ documentoId }) => documentoId,
  },
];

export const ESCENARIOS_LECTURA = {
  legal_consultas: {
    descripcion:
      "Comprueba las fichas, referencias y destinos de Legal con cuentas autorizadas y de otra área.",
    operaciones: [
      { ruta: LEGAL + "/fichas" },
      { ruta: LEGAL + "/referencias" },
      { ruta: REFERENCIA_LEGAL },
      { ruta: DESTINOS_LEGAL },
    ],
    async preparar(laboratorio) {
      const rol = "coordinador_legal";
      const filas = await leerFixtureCoordinacion(laboratorio, rol);
      const referencia = filas.find(
        (x) => x.tipo === "REFERENCIA_LEGAL" && x.estado === "CONFIRMADO",
      );
      const comprobaciones = [
        [LEGAL + "/fichas", "LEGAL"],
        [LEGAL + "/referencias", "REFERENCIA_LEGAL"],
      ].flatMap(([ruta, tipo]) => {
        const confirmadas = filas.filter(
          (ficha) => ficha.tipo === tipo && ficha.estado === "CONFIRMADO",
        );
        const base = {
          ruta,
          estado: 200,
          id: () => laboratorio.beneficiariaId,
          omitir: confirmadas.length
            ? undefined
            : "Falta una ficha confirmada de " + tipo + " en la semilla.",
        };
        return [
          {
            ...base,
            caso: tipo + " visible para Coordinación",
            rol,
            comprobar: ({ datos }) =>
              datos?.total === confirmadas.length &&
              lista(
                datos.datos,
                (ficha) =>
                  confirmadas.some(({ id }) => id === ficha.id) &&
                  ficha.tipo === tipo,
              ),
          },
          {
            ...base,
            caso: tipo + " queda fuera del listado de otra área",
            rol: "coordinador_medicina",
            comprobar: ({ datos }) =>
              datos?.total === 0 && datos.datos?.length === 0,
          },
        ];
      });
      const detalle = {
        ruta: REFERENCIA_LEGAL,
        id: () => referencia?.id,
        omitir: referencia
          ? undefined
          : "Falta una referencia legal confirmada.",
      };
      return [
        ...comprobaciones,
        {
          ...detalle,
          caso: "detalle de referencia confirmada",
          rol,
          estado: 200,
          comprobar: ({ datos }) =>
            datos?.id === referencia.id &&
            datos.tipo === "REFERENCIA_LEGAL" &&
            datos.estado === "CONFIRMADO",
        },
        {
          ...detalle,
          caso: "referencia oculta para otra área",
          rol: "coordinador_medicina",
          estado: 404,
          codigo: "REGISTRO_NO_ENCONTRADO",
        },
        {
          caso: "destinos de derivación admitidos",
          ruta: DESTINOS_LEGAL,
          rol: "abogado",
          estado: 200,
          comprobar: ({ datos }) =>
            Array.isArray(datos?.data) && datos.data.length > 0,
        },
        {
          caso: "destinos denegados sin capacidad",
          ruta: DESTINOS_LEGAL,
          rol: "secretaria",
          estado: 403,
          codigo: "ACCESO_DENEGADO",
        },
      ];
    },
  },
  catalogos_admision: {
    descripcion:
      "Consulta catálogos geográficos y de alta, con un tipo inexistente y una cuenta sin capacidad.",
    pasos: catalogos,
  },
  documentos_lectura: {
    descripcion:
      "Comprueba visibilidad, contexto, metadatos, versiones y descarga del PDF sintético.",
    pasos: documentos,
  },
  trabajo_social_fichas: {
    descripcion:
      "Verifica la proyección y el total del listado de Trabajo Social según el área.",
    operaciones: [{ ruta: SOCIAL }],
    async preparar(laboratorio) {
      const rol = "coordinador_trabajo_social";
      const filas = await leerFixtureCoordinacion(laboratorio, rol);
      const esperadas = filas.filter(
        (x) => x.tipo === "SOCIAL" && x.estado === "CONFIRMADO",
      );
      const caso = {
        ruta: SOCIAL,
        estado: 200,
        id: () => laboratorio.beneficiariaId,
        omitir: esperadas.length
          ? undefined
          : "Falta una ficha social confirmada en el caso sintético.",
      };
      return [
        {
          ...caso,
          caso: "Trabajo Social ve el historial confirmado",
          rol,
          comprobar: ({ datos }) =>
            datos?.total === esperadas.length &&
            lista(
              datos?.datos,
              (ficha) =>
                esperadas.some(({ id }) => id === ficha.id) &&
                ficha.tipo === "SOCIAL" &&
                ficha.estado === "CONFIRMADO",
            ),
        },
        {
          ...caso,
          caso: "otra área recibe una página vacía",
          rol: "coordinador_medicina",
          comprobar: ({ datos }) =>
            datos?.total === 0 && datos.datos?.length === 0,
        },
      ];
    },
  },
};
