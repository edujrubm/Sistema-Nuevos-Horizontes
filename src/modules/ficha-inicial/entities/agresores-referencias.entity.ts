import { EntitySchema } from "typeorm";

export const PersonaAgresora = new EntitySchema<{
  id: string;
  nombre: string;
  cui: string | null;
  tipoDocumento: string | null;
  otroTipoDocumento: string | null;
  telefono: string | null;
  direccion: string | null;
}>({
  name: "PersonaAgresoraFicha",
  schema: "new_horizons",
  tableName: "persona_relacionada",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    nombre: { type: String },
    cui: { type: String, nullable: true },
    tipoDocumento: { name: "tipo_documento", type: String, nullable: true },
    otroTipoDocumento: {
      name: "otro_tipo_documento",
      type: String,
      nullable: true,
    },
    telefono: { type: String, nullable: true },
    direccion: { type: String, nullable: true },
  },
});
export const AgresorFichaPerfil = new EntitySchema<{
  id: string;
  personaId: string;
}>({
  name: "AgresorFichaPerfil",
  schema: "new_horizons",
  tableName: "agresor",
  columns: {
    id: { name: "agresor_id", type: "bigint", primary: true, generated: true },
    personaId: { name: "persona_id", type: "bigint" },
  },
});
export interface AgresionAtencion {
  fichaId: string;
  agresorId: string;
  activo: boolean;
  nombre: string | null;
  tipoDocumento: string | null;
  documento: string | null;
  otroTipoDocumento: string | null;
  edad: number | null;
  ocupacion: string | null;
  lugarTrabajo: string | null;
  ingresoMensual: string | null;
  conocimiento: string | null;
  relacionId: string | null;
  detalleOtraRelacion: string | null;
  telefono: string | null;
  direccion: string | null;
  horarioInicio: string | null;
  horarioFin: string | null;
}
export const AgresionFicha = new EntitySchema<AgresionAtencion>({
  name: "AgresionFicha",
  schema: "new_horizons",
  tableName: "agresores_ficha_atencion",
  columns: {
    fichaId: { name: "ficha_atencion_id", type: "bigint", primary: true },
    agresorId: { name: "id_agresor", type: "bigint", primary: true },
    activo: { type: Boolean },
    nombre: { name: "nombre_atencion", type: String, nullable: true },
    tipoDocumento: {
      name: "tipo_documento_atencion",
      type: String,
      nullable: true,
    },
    documento: { name: "documento_atencion", type: String, nullable: true },
    otroTipoDocumento: {
      name: "otro_tipo_documento_atencion",
      type: String,
      nullable: true,
    },
    edad: { name: "edad_atencion", type: "smallint", nullable: true },
    ocupacion: { name: "ocupacion_atencion", type: String, nullable: true },
    lugarTrabajo: {
      name: "lugar_trabajo_atencion",
      type: String,
      nullable: true,
    },
    ingresoMensual: {
      name: "ingreso_mensual_atencion",
      type: "numeric",
      nullable: true,
    },
    conocimiento: {
      name: "conocimiento_violencia_sexual_atencion",
      type: String,
      nullable: true,
    },
    relacionId: { name: "relacion_agresor_id", type: "bigint", nullable: true },
    detalleOtraRelacion: {
      name: "detalle_otra_relacion",
      type: String,
      nullable: true,
    },
    telefono: { name: "telefono_atencion", type: String, nullable: true },
    direccion: { name: "direccion_atencion", type: String, nullable: true },
    horarioInicio: {
      name: "horario_inicio_atencion",
      type: "time",
      nullable: true,
    },
    horarioFin: { name: "horario_fin_atencion", type: "time", nullable: true },
  },
});
export const RelacionAgresorFicha = new EntitySchema<{
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}>({
  name: "RelacionAgresorFicha",
  schema: "new_horizons",
  tableName: "relacion_agresor",
  columns: {
    id: { name: "relacion_agresor_id", type: "bigint", primary: true },
    codigo: { type: String },
    nombre: { type: String },
    activo: { type: Boolean },
  },
});
export interface ReferenciaFichaDatos {
  id: string;
  fichaId: string;
  tipo: string;
  internaId: string | null;
  externaId: string | null;
  destino: string;
  activo: boolean;
}
export const ReferenciaFicha = new EntitySchema<ReferenciaFichaDatos>({
  name: "ReferenciaFicha",
  schema: "new_horizons",
  tableName: "ficha_referencia_recomendada",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    fichaId: { name: "ficha_atencion_id", type: "bigint" },
    tipo: { type: String },
    internaId: {
      name: "referencia_interna_id",
      type: "bigint",
      nullable: true,
    },
    externaId: {
      name: "referencia_externa_id",
      type: "bigint",
      nullable: true,
    },
    destino: { name: "destino_atencion", type: String },
    activo: { type: Boolean },
  },
});
export const ReferenciaInternaFicha = new EntitySchema<{
  id: string;
  nombre: string;
}>({
  name: "ReferenciaInternaFicha",
  schema: "new_horizons",
  tableName: "referencia_interna",
  columns: {
    id: { name: "referencia_interna_id", type: "bigint", primary: true },
    nombre: { name: "tipo", type: String },
  },
});
export const ReferenciaExternaFicha = new EntitySchema<{
  id: string;
  nombre: string;
}>({
  name: "ReferenciaExternaFicha",
  schema: "new_horizons",
  tableName: "referencia_externa",
  columns: {
    id: { name: "referencia_externa_id", type: "bigint", primary: true },
    nombre: { name: "tipo", type: String },
  },
});
export const OrigenReferenciaFicha = new EntitySchema<{
  id: string;
  nombre: string;
  activo: boolean;
}>({
  name: "OrigenReferenciaFicha",
  schema: "new_horizons",
  tableName: "origen_referencia",
  columns: {
    id: { name: "origen_referencia_id", type: "bigint", primary: true },
    nombre: { type: String },
    activo: { type: Boolean },
  },
});
