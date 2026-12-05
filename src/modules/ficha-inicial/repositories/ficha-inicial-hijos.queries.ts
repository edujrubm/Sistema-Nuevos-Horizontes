import { EntityManager } from "typeorm";

import { GuardarHijoPaginaDto } from "../dto/actualizar-pagina.dto";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { NinoEntity } from "../../ninos/entities/nino.entity";

type ResultadoGuardadoHijos =
  | { hijos: NinoEntity[] }
  | { estado: "HIJO_NO_ENCONTRADO" }
  | { estado: "HIJO_OTRO_EXPEDIENTE" }
  | { estado: "CONFLICTO_VERSION_HIJO" }
  | { estado: "CUI_DUPLICADO" };

/** Guarda los hijos usando la transacción de la página y su bloqueo vigente. */
export async function guardarHijosPagina(
  manager: EntityManager,
  ficha: FichaInicialEntity,
  entradas: GuardarHijoPaginaDto[],
): Promise<ResultadoGuardadoHijos> {
  const ninos = manager.getRepository(NinoEntity);
  const hijosGuardados: NinoEntity[] = [];
  for (const entrada of entradas) {
    if (entrada.id) {
      const nino = await ninos.findOne({
        where: { id: entrada.id },
        lock: { mode: "pessimistic_write" },
      });
      if (!nino) return { estado: "HIJO_NO_ENCONTRADO" };
      if (nino.expedienteId !== ficha.expedienteId)
        return { estado: "HIJO_OTRO_EXPEDIENTE" };
      if (nino.version !== entrada.version)
        return { estado: "CONFLICTO_VERSION_HIJO" };
      if (entrada.cui && entrada.cui !== nino.cui) {
        const duplicado = await ninos.findOne({ where: { cui: entrada.cui } });
        if (duplicado) return { estado: "CUI_DUPLICADO" };
      }
      Object.assign(nino, {
        ...(entrada.nombre !== undefined && {
          nombre: entrada.nombre.trim(),
        }),
        ...(entrada.cui !== undefined && { cui: entrada.cui.trim() }),
        ...(entrada.fechaNacimiento !== undefined && {
          fechaNacimiento: entrada.fechaNacimiento,
        }),
        ...(entrada.reconocido !== undefined && {
          reconocido: entrada.reconocido,
        }),
        ...(entrada.genero !== undefined && { genero: entrada.genero }),
      });
      hijosGuardados.push(await ninos.save(nino));
      continue;
    }
    if (entrada.cui) {
      const duplicado = await ninos.findOne({ where: { cui: entrada.cui } });
      if (duplicado) return { estado: "CUI_DUPLICADO" };
    }
    hijosGuardados.push(
      await ninos.save(
        ninos.create({
          expedienteId: ficha.expedienteId,
          nombre: entrada.nombre!.trim(),
          cui: entrada.cui?.trim() ?? null,
          fechaNacimiento: entrada.fechaNacimiento ?? null,
          reconocido: entrada.reconocido ?? null,
          genero: entrada.genero ?? null,
        }),
      ),
    );
  }
  return { hijos: hijosGuardados };
}
