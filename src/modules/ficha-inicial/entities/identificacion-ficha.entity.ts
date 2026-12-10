import { EntitySchema } from "typeorm";
function catalogo(name: string, tableName: string, clave: string) {
  return new EntitySchema<{ id: string; nombre: string; activo: boolean }>({
    name,
    schema: "new_horizons",
    tableName,
    columns: {
      id: { name: clave, type: "bigint", primary: true },
      nombre: { type: String },
      activo: { type: Boolean },
    },
  });
}
export const IdiomaFicha = catalogo(
  "IdiomaFicha",
  "idioma_atencion",
  "idioma_atencion_id",
);
export const EstadoMigratorioFicha = catalogo(
  "EstadoMigratorioFicha",
  "estado_migratorio",
  "estado_migratorio_id",
);
export const FotoIdentificacionFicha = new EntitySchema<{
  id: string;
  fichaId: string;
  nacionalidad: string | null;
  paisId: string | null;
}>({
  name: "FotoIdentificacionFicha",
  schema: "new_horizons",
  tableName: "ficha_atencion_foto_demografica",
  columns: {
    id: { type: "bigint", primary: true },
    fichaId: { name: "ficha_atencion_id", type: "bigint" },
    nacionalidad: {
      name: "nacionalidad_declarada",
      type: String,
      nullable: true,
    },
    paisId: { name: "nacionalidad_pais_id", type: "bigint", nullable: true },
  },
});
export const FotoCategoriaFicha = new EntitySchema<{
  id: string;
  fotoId: string;
  codigo: string;
  detalle: string;
  activo: boolean;
}>({
  name: "FotoCategoriaFicha",
  schema: "new_horizons",
  tableName: "foto_categoria_residencial",
  columns: {
    id: { type: "bigint", primary: true, generated: true },
    fotoId: { name: "foto_demografica_id", type: "bigint" },
    codigo: { name: "categoria_codigo", type: String },
    detalle: { type: String },
    activo: { type: Boolean },
  },
});
