import { EntitySchema } from "typeorm";

interface OpcionDemografica {
  id: string;
  nombre: string;
  esOtro?: boolean;
}

function catalogo(
  nombre: string,
  tabla: string,
  clave: string,
  tieneOtro = true,
) {
  return new EntitySchema<OpcionDemografica>({
    name: nombre,
    schema: "new_horizons",
    tableName: tabla,
    columns: {
      id: { name: clave, type: "bigint", primary: true },
      nombre: { type: String },
      ...(tieneOtro ? { esOtro: { name: "es_otro", type: Boolean } } : {}),
    },
  });
}

export const EstadoCivilFicha = catalogo(
  "EstadoCivilFicha",
  "estado_civil",
  "estado_civil_id",
  false,
);
export const EtniaFicha = catalogo("EtniaFicha", "etnia", "etnia_id");
export const OcupacionFicha = catalogo(
  "OcupacionFicha",
  "ocupacion",
  "ocupacion_id",
);
export const EscolaridadFicha = catalogo(
  "EscolaridadFicha",
  "nivel_estudio",
  "nivel_estudio_id",
);
export const DuracionAgresionFicha = catalogo(
  "DuracionAgresionFicha",
  "duracion_agresion",
  "duracion_agresion_id",
  false,
);
