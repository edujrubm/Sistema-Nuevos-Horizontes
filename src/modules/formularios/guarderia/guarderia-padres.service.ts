import { Injectable } from "@nestjs/common";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaPadresRepository } from "./repositories/guarderia-padres.repository";
import {
  CrearPadreGuarderiaDto,
  EditarPadreGuarderiaDto,
} from "./dto/padre-guarderia.dto";
@Injectable()
export class GuarderiaPadresService {
  constructor(private readonly repo: GuarderiaPadresRepository) {}
  listar(beneficiariaId: string, ninoId: string, filtro: ListaDto, actorId: string) {
    return this.repo.listar(beneficiariaId, ninoId, filtro, actorId);
  }
  crear(beneficiariaId: string, ninoId: string, dto: CrearPadreGuarderiaDto, actorId: string) {
    return this.repo.crear(beneficiariaId, ninoId, dto, actorId);
  }
  editar(
    beneficiariaId: string,
    ninoId: string,
    id: string,
    dto: EditarPadreGuarderiaDto,
    actorId: string,
  ) {
    return this.repo.editar(beneficiariaId, ninoId, id, dto, actorId);
  }
}
