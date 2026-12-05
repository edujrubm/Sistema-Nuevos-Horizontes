const fs = require("node:fs");
const path = require("node:path");

const DESDE = 28;

const FASES = [
  { desde: 28, hasta: 28, nombre: "Ficha de atención consolidada" },
  { desde: 29, hasta: 29, nombre: "Demografía y reportería" },
  { desde: 30, hasta: 30, nombre: "Expediente, identidad y geografía" },
  { desde: 31, hasta: 31, nombre: "Dominios y vínculos de área" },
  { desde: 32, hasta: 32, nombre: "Integridad e historia" },
  { desde: 33, hasta: 33, nombre: "Ficha estructurada fuera de JSONB" },
  { desde: 34, hasta: 34, nombre: "Catálogos de reportes administrativos" },
];

const DINAMICAS = {
  "028_ficha_atencion_consolidada.sql": [
    {
      accion: "CREAR_TABLA_CONDICIONAL",
      objetos: [
        "new_horizons.ficha_atencion_agresion|new_horizons.ficha_inicial_agresion",
        "new_horizons.ficha_atencion_objeto_agresion|new_horizons.ficha_inicial_objeto_agresion",
      ],
      nota: "Crea la variante correspondiente a la familia de ficha presente.",
    },
    {
      accion: "ELIMINAR_INDICES_SI_EQUIVALENTES",
      objetos: [
        "new_horizons.ix_ficha_seccion_ficha",
        "new_horizons.ix_ficha_atencion_seccion",
      ],
      nota: "Sólo elimina el índice no único cuando PostgreSQL confirma que una restricción UNIQUE cubre exactamente la misma clave.",
    },
    {
      accion: "RENOMBRAR_TABLAS_CONDICIONAL",
      objetos: [
        "ficha_inicial->ficha_atencion",
        "ficha_inicial_seccion->ficha_atencion_seccion",
        "agresores_ficha_inicial->agresores_ficha_atencion",
        "ficha_inicial_agresion->ficha_atencion_agresion",
        "ficha_inicial_objeto_agresion->ficha_atencion_objeto_agresion",
        "ficha_inicial_sit_riesgo->ficha_atencion_sit_riesgo",
        "ficha_inicial_tipo_violencia->ficha_atencion_tipo_violencia",
        "ficha_inicial_motivo_consulta->ficha_atencion_motivo_consulta",
        "ficha_inicial_situacion_socioeconomica->ficha_atencion_situacion_socioeconomica",
      ],
      nota: "Sólo renombra cuando existe el origen y no existe el destino; si coexisten no fusiona datos.",
    },
    {
      accion: "ELIMINAR_TABLAS_SI_VACIAS",
      objetos: [
        "ficha_inicial_seccion",
        "agresores_ficha_inicial",
        "ficha_inicial_agresion",
        "ficha_inicial_objeto_agresion",
        "ficha_inicial_sit_riesgo",
        "ficha_inicial_tipo_violencia",
        "ficha_inicial_motivo_consulta",
        "ficha_inicial_situacion_socioeconomica",
        "ficha_inicial_ref_interna",
        "ficha_inicial_ref_externa",
        "ficha_inicial",
      ].map((objeto) => `new_horizons.${objeto}`),
      nota: "La migración falla si cualquiera de las tablas existentes contiene filas.",
    },
  ],
  "030_expediente_identidad_geografia_consolidada.sql": [
    {
      accion: "INSERTAR_DATOS_CATALOGO",
      objetos: ["new_horizons.pais"],
      nota: "Inserta países ausentes mediante CTE y comparación insensible a mayúsculas.",
    },
  ],
  "032_integridad_historia_consolidada.sql": [
    {
      accion: "ALTERAR_TABLAS_DINAMICAMENTE",
      objetos: [
        "consulta_medica",
        "ficha_guarderia",
        "ficha_legal",
        "ficha_social",
        "psicologia_mujer",
        "psicologia_ninez",
        "referencia_legal",
      ].map((objeto) => `new_horizons.${objeto}`),
      nota: "Retira la columna tipo redundante y valida el tipo contra formulario_area.",
    },
  ],
};

const CICLOS_RELEVANTES = [
  {
    objeto: "Familia ficha_inicial",
    migraciones: [28],
    resultado:
      "Renombrada y consolidada como familia ficha_atencion; los remanentes heredados sólo se retiran vacíos.",
  },
  {
    objeto: "hoja_evolutiva / entrada_evolutiva",
    migraciones: [29, 30],
    resultado:
      "hoja_evolutiva se retira; entrada_evolutiva pasa de formulario a expediente y área obligatorios, con vista de compatibilidad.",
  },
  {
    objeto: "derivacion_area",
    migraciones: [29, 30, 31],
    resultado:
      "Se crea ligada a formulario, admite transición dual y termina ligada directamente a expediente y área.",
  },
  {
    objeto: "documento_area",
    migraciones: [30, 31],
    resultado:
      "Pasa de origen por formulario o directo a vínculo obligatorio con expediente y área.",
  },
  {
    objeto: "Área residencial",
    migraciones: [28, 29, 31],
    resultado:
      "Las banderas se normalizan en categorías; después se elimina area_residencial y las categorías quedan vinculadas a residencia.",
  },
  {
    objeto: "Catálogo y relación de agresiones",
    migraciones: [28, 31],
    resultado:
      "La relación ficha_atencion_agresion puede crearse condicionalmente, se normaliza con el renombre y luego se retira junto con agresiones; ficha_atencion_tipo_violencia queda como relación canónica.",
  },
  {
    objeto: "Identidad relacionada",
    migraciones: [30, 32],
    resultado:
      "Se sustituye identidad repetida por persona_relacionada y se enlazan agresores, padres, responsables y acompañantes.",
  },
  {
    objeto: "Parentesco de responsable de Guardería",
    migraciones: [31],
    resultado:
      "La relación catalogada introducida en 076 se revierte inmediatamente en 077 a texto libre; parentesco_id y otro_parentesco no quedan vigentes.",
  },
  {
    objeto: "Estado de estudio",
    migraciones: [32],
    resultado:
      "La tabla estado_estudio y su FK se sustituyen por beneficiaria.estudia_actualmente boolean.",
  },
  {
    objeto: "Estado de Albergue",
    migraciones: [32],
    resultado:
      "La tabla estado_albergue y su FK se retiran; el estado vigente se deriva en v_estado_estancia_albergue.",
  },
  {
    objeto: "Datos estructurados de Ficha Inicial",
    migraciones: [32, 33],
    resultado:
      "Identidad, otros, relaciones, agresores, apoyo y referencias salen de JSONB; ficha_atencion_seccion queda restringida a narrativas.",
  },
];

/** Divide SQL sin cortar cuerpos dollar-quoted ni cadenas. */
function dividirSentencias(sql) {
  const sentencias = [];
  let actual = "";
  let comillaSimple = false;
  let comillaDoble = false;
  let comentarioLinea = false;
  let comentarioBloque = false;
  let dollar = null;
  for (let i = 0; i < sql.length; i += 1) {
    const caracter = sql[i];
    const siguiente = sql[i + 1];
    if (comentarioLinea) {
      if (caracter === "\n") comentarioLinea = false;
      continue;
    }
    if (comentarioBloque) {
      if (caracter === "*" && siguiente === "/") {
        comentarioBloque = false;
        i += 1;
      }
      continue;
    }
    if (!comillaSimple && !comillaDoble && !dollar) {
      if (caracter === "-" && siguiente === "-") {
        comentarioLinea = true;
        i += 1;
        continue;
      }
      if (caracter === "/" && siguiente === "*") {
        comentarioBloque = true;
        i += 1;
        continue;
      }
      if (caracter === "$") {
        const coincidencia = sql
          .slice(i)
          .match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
        if (coincidencia) {
          dollar = coincidencia[0];
          actual += dollar;
          i += dollar.length - 1;
          continue;
        }
      }
    } else if (dollar && sql.startsWith(dollar, i)) {
      actual += dollar;
      i += dollar.length - 1;
      dollar = null;
      continue;
    }
    if (
      !dollar &&
      !comillaDoble &&
      caracter === "'" &&
      siguiente === "'" &&
      comillaSimple
    ) {
      actual += "''";
      i += 1;
      continue;
    }
    if (!dollar && !comillaDoble && caracter === "'")
      comillaSimple = !comillaSimple;
    if (!dollar && !comillaSimple && caracter === '"')
      comillaDoble = !comillaDoble;
    if (caracter === ";" && !comillaSimple && !comillaDoble && !dollar) {
      if (actual.trim()) sentencias.push(actual.trim());
      actual = "";
    } else {
      actual += caracter;
    }
  }
  if (actual.trim()) sentencias.push(actual.trim());
  return sentencias;
}

function nombreObjeto(valor) {
  return valor.replace(/[";,()]/g, "").toLowerCase();
}

function operacionDe(sentencia) {
  const reglas = [
    ["CREAR_TABLA", /^CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([^\s(]+)/i],
    ["ALTERAR_TABLA", /^ALTER\s+TABLE(?:\s+ONLY)?\s+([^\s;]+)/i],
    ["ELIMINAR_TABLA", /^DROP\s+TABLE(?:\s+IF\s+EXISTS)?\s+([^\s;,]+)/i],
    ["CREAR_VISTA", /^CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+([^\s(]+)/i],
    ["ELIMINAR_VISTA", /^DROP\s+VIEW(?:\s+IF\s+EXISTS)?\s+([^\s;,]+)/i],
    ["CREAR_FUNCION", /^CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([^\s(]+)/i],
    ["ELIMINAR_FUNCION", /^DROP\s+FUNCTION(?:\s+IF\s+EXISTS)?\s+([^\s;(]+)/i],
    [
      "CREAR_INDICE",
      /^CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+IF\s+NOT\s+EXISTS)?\s+([^\s;]+)/i,
    ],
    ["ELIMINAR_INDICE", /^DROP\s+INDEX(?:\s+IF\s+EXISTS)?\s+([^\s;,]+)/i],
    ["CREAR_TRIGGER", /^CREATE\s+(?:CONSTRAINT\s+)?TRIGGER\s+([^\s;]+)/i],
    ["ELIMINAR_TRIGGER", /^DROP\s+TRIGGER(?:\s+IF\s+EXISTS)?\s+([^\s;]+)/i],
    ["INSERTAR_DATOS", /^INSERT\s+INTO\s+([^\s(]+)/i],
    ["ACTUALIZAR_DATOS", /^UPDATE\s+([^\s;]+)/i],
    ["ELIMINAR_DATOS", /^DELETE\s+FROM\s+([^\s;]+)/i],
    ["BLOQUEAR_TABLA", /^LOCK\s+TABLE\s+([^\s,;]+)/i],
    [
      "COMENTAR_OBJETO",
      /^COMMENT\s+ON\s+(?:TABLE|VIEW|COLUMN|FUNCTION)\s+([^\s;]+)/i,
    ],
  ];
  for (const [accion, expresion] of reglas) {
    const coincidencia = sentencia.match(expresion);
    if (coincidencia) return { accion, objeto: nombreObjeto(coincidencia[1]) };
  }
  return null;
}

function clasificar(operaciones, dinamicas) {
  const tipos = new Set();
  for (const { accion } of operaciones) {
    if (accion.startsWith("CREAR_")) tipos.add("CREACION");
    if (accion.startsWith("ALTERAR_") || accion.startsWith("COMENTAR_"))
      tipos.add("ALTERACION");
    if (accion.startsWith("ELIMINAR_")) tipos.add("RETIRO");
    if (accion.endsWith("_DATOS")) tipos.add("DATOS");
    if (accion === "BLOQUEAR_TABLA" || accion.includes("TRIGGER"))
      tipos.add("PROTECCION");
  }
  for (const { accion } of dinamicas) {
    if (accion.includes("CREAR")) tipos.add("CREACION");
    if (accion.includes("ALTERAR") || accion.includes("RENOMBRAR"))
      tipos.add("ALTERACION");
    if (accion.includes("ELIMINAR")) tipos.add("RETIRO");
    if (accion.includes("INSERTAR")) tipos.add("DATOS");
  }
  return [...tipos].sort();
}

function construirCiclosTablas(migraciones) {
  const tablas = new Map();
  const agregar = (objeto, evento) => {
    const normalizado = objeto.includes(".")
      ? objeto
      : `new_horizons.${objeto}`;
    if (!tablas.has(normalizado)) tablas.set(normalizado, []);
    tablas.get(normalizado).push(evento);
  };
  for (const migracion of migraciones) {
    for (const operacion of migracion.operaciones) {
      if (
        !["CREAR_TABLA", "ALTERAR_TABLA", "ELIMINAR_TABLA"].includes(
          operacion.accion,
        )
      )
        continue;
      agregar(operacion.objeto, {
        migracion: migracion.numero,
        accion: operacion.accion,
      });
    }
    for (const operacion of migracion.operaciones_dinamicas) {
      if (operacion.accion === "CREAR_TABLA_CONDICIONAL") {
        for (const alternativas of operacion.objetos) {
          for (const objeto of alternativas.split("|")) {
            agregar(objeto, {
              migracion: migracion.numero,
              accion: "CREAR_TABLA_SI_FALTA_FAMILIA_ACTIVA",
            });
          }
        }
      }
      if (operacion.accion === "RENOMBRAR_TABLAS_CONDICIONAL") {
        for (const pareja of operacion.objetos) {
          const [origen, destino] = pareja.split("->");
          agregar(origen, {
            migracion: migracion.numero,
            accion: "RENOMBRADA_A",
            destino: `new_horizons.${destino}`,
          });
          agregar(destino, {
            migracion: migracion.numero,
            accion: "REUTILIZADA_COMO_DESTINO",
            origen: `new_horizons.${origen}`,
          });
        }
      }
      if (operacion.accion === "ELIMINAR_TABLAS_SI_VACIAS") {
        for (const objeto of operacion.objetos)
          agregar(objeto, {
            migracion: migracion.numero,
            accion: "ELIMINAR_SI_VACIA",
          });
      }
      if (operacion.accion === "ALTERAR_TABLAS_DINAMICAMENTE") {
        for (const objeto of operacion.objetos)
          agregar(objeto, {
            migracion: migracion.numero,
            accion: "ALTERAR_TABLA_DINAMICA",
          });
      }
    }
  }
  return [...tablas.entries()]
    .map(([tabla, eventos]) => {
      const ultima = eventos.at(-1).accion;
      const estado =
        ultima === "ELIMINAR_TABLA" || ultima === "ELIMINAR_SI_VACIA"
          ? "RETIRADA_EN_LA_SECUENCIA"
          : ultima === "RENOMBRADA_A"
            ? "RENOMBRADA_EN_LA_SECUENCIA"
            : "VIGENTE_O_TRANSFORMADA";
      return { tabla, estado, eventos };
    })
    .sort((a, b) => a.tabla.localeCompare(b.tabla));
}

function construirAuditoria(root) {
  const directorio = path.join(root, "database/migrations");
  const manifiesto = JSON.parse(
    fs.readFileSync(path.join(directorio, "manifest.json"), "utf8"),
  );
  const seleccion = manifiesto.migraciones.filter(
    ({ archivo }) => Number(archivo.slice(0, 3)) >= DESDE,
  );
  const migraciones = seleccion.map(({ archivo, sha256, componentes = [] }) => {
    const numero = Number(archivo.slice(0, 3));
    const sql = fs.readFileSync(path.join(directorio, archivo), "utf8");
    const operaciones = dividirSentencias(sql).map(operacionDe).filter(Boolean);
    const dinamicas = DINAMICAS[archivo] || [];
    return {
      numero,
      archivo,
      sha256,
      fase: FASES.find((fase) => numero >= fase.desde && numero <= fase.hasta)
        .nombre,
      origenes_historicos: componentes,
      tipos: clasificar(operaciones, dinamicas),
      operaciones,
      operaciones_dinamicas: dinamicas,
    };
  });
  const porTipo = {};
  for (const migracion of migraciones) {
    for (const tipo of migracion.tipos)
      porTipo[tipo] = (porTipo[tipo] || 0) + 1;
  }
  const ciclosTablas = construirCiclosTablas(migraciones);
  const creadasYRetiradas = ciclosTablas.filter(({ eventos }) => {
    const acciones = eventos.map(({ accion }) => accion);
    return (
      acciones.some((accion) => accion.startsWith("CREAR_TABLA")) &&
      acciones.some((accion) => accion.startsWith("ELIMINAR"))
    );
  });
  return {
    version: 2,
    alcance: {
      desde: migraciones[0].archivo,
      hasta: migraciones.at(-1).archivo,
      total: migraciones.length,
      componentes_historicos: migraciones.reduce(
        (total, migracion) => total + migracion.origenes_historicos.length,
        0,
      ),
      criterio:
        "Serie consolidada autorizada que sustituye las migraciones históricas 028-119; no sustituye un registro de ejecución por ambiente.",
    },
    resumen: {
      por_tipo: Object.fromEntries(Object.entries(porTipo).sort()),
      fases: FASES.map((fase) => ({
        ...fase,
        total: migraciones.filter(
          (migracion) =>
            migracion.numero >= fase.desde && migracion.numero <= fase.hasta,
        ).length,
      })),
    },
    ciclos_relevantes: CICLOS_RELEVANTES,
    tablas: {
      nota: "El estado se deduce del orden SQL, no certifica que una migración se haya ejecutado en un ambiente concreto.",
      creadas_condicionalmente_y_retiradas_en_el_rango: creadasYRetiradas,
      reutilizadas_o_transformadas: ciclosTablas.filter(
        ({ eventos }) => eventos.length > 1,
      ),
      inventario: ciclosTablas,
    },
    migraciones,
  };
}

function serializar(auditoria) {
  return `${JSON.stringify(auditoria, null, 2)}\n`;
}

if (require.main === module) {
  try {
    const root = path.resolve(__dirname, "..");
    const destino = path.join(root, "database/migrations/auditoria.json");
    const contenido = serializar(construirAuditoria(root));
    if (process.argv.includes("--check")) {
      if (
        !fs.existsSync(destino) ||
        fs.readFileSync(destino, "utf8") !== contenido
      ) {
        throw new Error(
          "auditoria.json no coincide con las migraciones actuales.",
        );
      }
      console.log("Auditoría de migraciones vigente.");
    } else {
      fs.writeFileSync(destino, contenido);
      console.log(`Auditoría escrita en ${path.relative(root, destino)}.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { construirAuditoria, dividirSentencias };
