import { Injectable } from "@nestjs/common";
import { ErrorApi } from "../../../common/errors/error-api";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaRepository } from "./repositories/guarderia.repository";
import { FormularioSharedService } from "../shared/formulario-shared.service";
@Injectable()
export class GuarderiaService {
  constructor(
    private readonly repository: GuarderiaRepository,
    private readonly fichas: FormularioSharedService,
  ) {}
  private estadoConfirmado(): string {
    const estado = process.env.FORM_CONFIRMED_STATE_CODE;
    if (!estado) throw new ErrorApi("CONFIGURACION_INCOMPLETA");
    return estado;
  }
  listarHijos(id: string, filtro: ListaDto, actorId: string) {
    return this.repository.listarHijos(id, filtro, this.estadoConfirmado(), actorId);
  }
  listarFichas(id: string, filtro: ListaDto, actorId: string) {
    return this.fichas.listarHistorialGuarderia(id, filtro.pagina, filtro.limite, actorId);
  }
}
