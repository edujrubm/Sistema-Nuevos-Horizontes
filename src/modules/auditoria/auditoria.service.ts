import { Injectable, NotFoundException } from "@nestjs/common";

import { ConsultarAuditoriaDto } from "./dto/consultar-auditoria.dto";
import { AuditoriaRepository } from "./repositories/auditoria.repository";

@Injectable()
export class AuditoriaService {
  constructor(private readonly repository: AuditoriaRepository) {}

  async listar(filtro: ConsultarAuditoriaDto) {
    const { filas, total } = await this.repository.listar(filtro);
    return {
      data: filas,
      paginacion: { pagina: filtro.pagina, limite: filtro.limite, total },
    };
  }

  async detalle(id: string, usuarioId: string, motivo: string) {
    const revision = await this.repository.detalle(id, usuarioId, motivo);
    if (!revision)
      throw new NotFoundException("El evento de auditoría no existe");
    return { data: revision };
  }
}
