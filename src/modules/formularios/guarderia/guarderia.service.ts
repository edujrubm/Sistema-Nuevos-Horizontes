import { BuscarGuarderiaDto, ListarHijosGuarderiaDto } from "./dto/busqueda-guarderia.dto";
import { EditarHijoGuarderiaDto } from "./dto/editar-hijo-guarderia.dto";
import { GuardarResponsableGuarderiaDto } from "./dto/responsable-guarderia.dto";
import { DesvincularHijoDto } from "./dto/desvincular-hijo.dto";
import { CrearNinoDto } from "../../ninos/dto/crear-nino.dto";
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
  registrarHijo(id: string, entrada: CrearNinoDto, actorId: string) {
    return this.repository.registrarHijo(id, entrada, actorId);
  }
  desvincular(id: string, ninoId: string, entrada: DesvincularHijoDto, actorId: string) {
    return this.repository.desvincular(id, ninoId, actorId, entrada.accion, entrada.motivo);
  }

  editarHijo(id: string, ninoId: string, actorId: string, entrada: EditarHijoGuarderiaDto) {
    return this.repository.editarHijo(id, ninoId, actorId, entrada);
  }

  resolverEdicion(id: string, ninoId: string, actorId: string, accion: "aprobar" | "rechazar", motivo: string) {
    return this.repository.resolverEdicion(id, ninoId, actorId, accion, motivo);
  }

  listarResponsables(id: string, ninoId: string, actorId: string) {
    return this.repository.listarResponsables(id, ninoId, actorId);
  }

  guardarResponsable(id: string, ninoId: string, actorId: string, entrada: GuardarResponsableGuarderiaDto, responsableId?: string) {
    return this.repository.guardarResponsable(id, ninoId, actorId, entrada, responsableId);
  }

  quitarResponsable(id: string, ninoId: string, actorId: string, responsableId: string, version: number, motivo: string) {
    return this.repository.quitarResponsable(id, ninoId, actorId, responsableId, version, motivo);
  }

  buscar(filtro: BuscarGuarderiaDto, actorId: string) {
    return this.repository.buscar(filtro, actorId);
  }

  listarHijos(id: string, filtro: ListarHijosGuarderiaDto, actorId: string) {
    return this.repository.listarHijos(id, filtro, this.estadoConfirmado(), actorId);
  }
  listarFichas(id: string, filtro: ListaDto, actorId: string) {
    return this.fichas.listarHistorialGuarderia(id, filtro.pagina, filtro.limite, actorId);
  }
}
