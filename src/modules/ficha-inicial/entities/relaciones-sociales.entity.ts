import { EntitySchema } from "typeorm";
export const AcompananteInicial = new EntitySchema<{
  id: string;
  fichaId: string;
  nombre: string | null;
  cui: string | null;
  parentesco: string | null;
  otroParentesco: string | null;
  personaRelacionadaId: string | null;
}>({
  name: "AcompananteInicial",
  schema: "new_horizons",
  tableName: "acompanante_ficha_inicial",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    fichaId: { name: "ficha_atencion_id", type: "bigint" },
    personaRelacionadaId: { name: "persona_relacionada_id", type: "bigint", nullable: true },
    nombre: { type: String, nullable: true },
    cui: { name: "dpi", type: String, nullable: true },
    parentesco: { name: "parentesco_codigo", type: String, nullable: true },
    otroParentesco: { name: "otro_parentesco", type: String, nullable: true },
  },
});
export const ParentescoAcompanante = new EntitySchema<{
  codigo: string;
  nombre: string;
}>({
  name: "ParentescoAcompanante",
  schema: "new_horizons",
  tableName: "parentesco_acompanante",
  columns: {
    codigo: { type: String, primary: true },
    nombre: { type: String },
  },
});

interface RelacionSocial {
  id: string;
  propietarioId: string;
  opcionId: string;
  activo: boolean;
  detalle: string | null;
}
interface CatalogoSocial {
  id: string;
  nombre: string;
}
export const DiscapacidadFoto = new EntitySchema<RelacionSocial>({
  name: "DiscapacidadFoto",
  schema: "new_horizons",
  tableName: "foto_discapacidad",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    propietarioId: { name: "foto_demografica_id", type: "bigint" },
    opcionId: { name: "tipo_discapacidad_id", type: "bigint" },
    activo: { type: Boolean },
    detalle: { name: "detalle_otra", type: String, nullable: true },
  },
});
export const SocioeconomicaFicha = new EntitySchema<
  Omit<RelacionSocial, "detalle">
>({
  name: "SocioeconomicaFicha",
  schema: "new_horizons",
  tableName: "ficha_atencion_situacion_socioeconomica",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    propietarioId: { name: "ficha_atencion_id", type: "bigint" },
    opcionId: { name: "situacion_socioeconomica_id", type: "bigint" },
    activo: { type: Boolean },
  },
});
export const TipoDiscapacidadFicha = new EntitySchema<CatalogoSocial>({
  name: "TipoDiscapacidadFicha",
  schema: "new_horizons",
  tableName: "tipo_discapacidad",
  columns: {
    id: { name: "tipo_discapacidad_id", type: "bigint", primary: true },
    nombre: { type: String },
  },
});
export const TipoSocioeconomicaFicha = new EntitySchema<CatalogoSocial>({
  name: "TipoSocioeconomicaFicha",
  schema: "new_horizons",
  tableName: "situacion_socioeconomica",
  columns: {
    id: { name: "situacion_socioeconomica_id", type: "bigint", primary: true },
    nombre: { type: String },
  },
});
