import { EntityManager } from "typeorm";
import {
  IdiomaFicha,
  EstadoMigratorioFicha,
  FotoIdentificacionFicha,
  FotoCategoriaFicha,
} from "../entities/identificacion-ficha.entity";
import { CategoriaResidencialEntity } from "../../beneficiarias/entities/categoria-residencial.entity";
import { BeneficiariaEntity } from "../../beneficiarias/entities/beneficiaria.entity";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";

/** Consume los campos estructurados conservando el manager de la página. */
export async function guardarIdentificacionCatalogada(
  manager: EntityManager,
  fichaId: string,
  beneficiariaId: string,
  contenido: Record<string, unknown>,
) {
  for (const config of [
    { campo: "idiomaAtencion", destino: "idiomaId", catalogo: IdiomaFicha },
    {
      campo: "estadoMigratorio",
      destino: "estadoMigratorioId",
      catalogo: EstadoMigratorioFicha,
    },
  ]) {
    if (!(config.campo in contenido)) continue;
    const opcion = await manager
      .getRepository(config.catalogo)
      .findOne({
        where: { nombre: String(contenido[config.campo]), activo: true },
      });
    if (!opcion)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "La opción no existe en el catálogo.",
        [
          {
            campo: `identificacion.${config.campo}`,
            mensaje: "Selecciona una opción vigente.",
          },
        ],
      );
    await manager
      .getRepository(FichaInicialEntity)
      .update({ id: fichaId }, { [config.destino]: opcion.id });
    delete contenido[config.campo];
  }
  const { sexoDeclarado, nacionalidadDeclarada, nacionalidadPaisId } =
    contenido;
  if (
    [sexoDeclarado, nacionalidadDeclarada, nacionalidadPaisId].some(
      (v) => v !== undefined,
    )
  ) {
    await manager
      .getRepository(BeneficiariaEntity)
      .update(
        { id: beneficiariaId },
        {
          ...(sexoDeclarado !== undefined && {
            sexoDeclarado: sexoDeclarado as string,
          }),
          ...(nacionalidadDeclarada !== undefined && {
            nacionalidadDeclarada: nacionalidadDeclarada as string,
          }),
          ...(nacionalidadPaisId !== undefined && {
            nacionalidadPaisId: nacionalidadPaisId as string,
          }),
        },
      );
    if (nacionalidadDeclarada !== undefined || nacionalidadPaisId !== undefined)
      await manager
        .getRepository(FotoIdentificacionFicha)
        .update(
          { fichaId },
          {
            ...(nacionalidadDeclarada !== undefined && {
              nacionalidad: nacionalidadDeclarada as string,
            }),
            ...(nacionalidadPaisId !== undefined && {
              paisId: nacionalidadPaisId as string,
            }),
          },
        );
    delete contenido.sexoDeclarado;
    delete contenido.nacionalidadDeclarada;
    delete contenido.nacionalidadPaisId;
  }
}

const categorias = {
  colonia: "COLONIA",
  barrioPopular: "BARRIO_POPULAR",
  asentamiento: "ASENTAMIENTO",
  zona: "ZONA",
  aldea: "ALDEA",
  caserio: "CASERIO",
  canton: "CANTON",
  otroDetalleResidencial: "OTRO",
} as const;
export async function guardarCategoriasFicha(
  manager: EntityManager,
  fichaId: string,
  residenciaId: string,
  contenido: Record<string, unknown>,
) {
  const foto = await manager
    .getRepository(FotoIdentificacionFicha)
    .findOneByOrFail({ fichaId });
  for (const [campo, codigo] of Object.entries(categorias)) {
    if (!(campo in contenido)) continue;
    const valor = contenido[campo];
    if (typeof valor !== "string")
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "El detalle residencial debe ser texto.",
      );
    const detalle = valor.trim();
    const actual = await manager
      .getRepository(CategoriaResidencialEntity)
      .findOne({ where: { residenciaId, codigo } });
    if (actual)
      await manager
        .getRepository(CategoriaResidencialEntity)
        .save(
          Object.assign(actual, {
            ...(detalle && { detalle }),
            activo: !!detalle,
          }),
        );
    else if (detalle)
      await manager
        .getRepository(CategoriaResidencialEntity)
        .save({ residenciaId, codigo, detalle, activo: true });
    const historica = await manager
      .getRepository(FotoCategoriaFicha)
      .findOne({ where: { fotoId: foto.id, codigo } });
    if (historica)
      await manager
        .getRepository(FotoCategoriaFicha)
        .save(
          Object.assign(historica, {
            ...(detalle && { detalle }),
            activo: !!detalle,
          }),
        );
    else if (detalle)
      await manager
        .getRepository(FotoCategoriaFicha)
        .save({ fotoId: foto.id, codigo, detalle, activo: true });
    delete contenido[campo];
  }
}

export async function leerCategoriasFicha(
  manager: EntityManager,
  fichaId: string,
) {
  const foto = await manager
    .getRepository(FotoIdentificacionFicha)
    .findOne({ where: { fichaId } });
  const filas = foto
    ? await manager
        .getRepository(FotoCategoriaFicha)
        .find({ where: { fotoId: foto.id, activo: true } })
    : [];
  const resultado: Record<string, string> = {};
  for (const [campo, codigo] of Object.entries(categorias)) {
    const fila = filas.find((f) => f.codigo === codigo);
    if (fila) resultado[campo] = fila.detalle;
  }
  return resultado;
}
