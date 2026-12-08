import { EntitySchema } from "typeorm";

export interface SeleccionFicha {
  fichaId: string;
  opcionId: string;
  activo: boolean;
}
export interface OpcionFicha {
  id: string;
  nombre: string;
  esOtro: boolean;
}
export interface DetalleSeleccion {
  id: string;
  fichaId: string;
  opcionId: string;
  descripcion: string;
  activo: boolean;
}
function detalle(nombre: string, tabla: string, columna: string) {
  return new EntitySchema<DetalleSeleccion>({
    name: nombre,
    schema: "new_horizons",
    tableName: tabla,
    columns: {
      id: { type: "bigint", primary: true, generated: true },
      fichaId: { name: "ficha_atencion_id", type: "bigint" },
      opcionId: { name: columna, type: "bigint" },
      descripcion: { type: String },
      activo: { type: Boolean },
    },
  });
}
export const ViolenciaOtra = detalle(
  "ViolenciaOtra",
  "ficha_violencia_otra",
  "tipo_violencia_id",
);
export const ObjetoOtro = detalle(
  "ObjetoOtro",
  "ficha_objeto_otro",
  "objeto_agresor_id",
);
export const RiesgoOtro = detalle(
  "RiesgoOtro",
  "ficha_riesgo_otro",
  "situacion_riesgo_id",
);

function relacion(nombre: string, tabla: string, columna: string) {
  return new EntitySchema<SeleccionFicha>({
    name: nombre,
    schema: "new_horizons",
    tableName: tabla,
    columns: {
      fichaId: { name: "ficha_atencion_id", type: "bigint", primary: true },
      opcionId: { name: columna, type: "bigint", primary: true },
      activo: { type: Boolean },
    },
  });
}
function catalogo(
  nombre: string,
  tabla: string,
  clave: string,
  etiqueta: string,
) {
  return new EntitySchema<OpcionFicha>({
    name: nombre,
    schema: "new_horizons",
    tableName: tabla,
    columns: {
      id: { name: clave, type: "bigint", primary: true },
      nombre: { name: etiqueta, type: String },
      esOtro: { name: "es_otro", type: Boolean },
    },
  });
}
export const ViolenciaFicha = relacion(
  "ViolenciaFicha",
  "ficha_atencion_tipo_violencia",
  "tipo_violencia_id",
);
export const ObjetoFicha = relacion(
  "ObjetoFicha",
  "ficha_atencion_objeto_agresion",
  "objeto_agresor_id",
);
export const RiesgoFicha = relacion(
  "RiesgoFicha",
  "ficha_atencion_sit_riesgo",
  "situacion_riesgo_id",
);
export const TipoViolencia = catalogo(
  "TipoViolenciaFicha",
  "tipo_violencia",
  "tipo_violencia_id",
  "tipo",
);
export const TipoObjeto = catalogo(
  "TipoObjetoFicha",
  "objeto_agresor",
  "objeto_agresor_id",
  "nombre",
);
export const TipoRiesgo = catalogo(
  "TipoRiesgoFicha",
  "situacion_riesgo",
  "situacion_riesgo_id",
  "nombre",
);
