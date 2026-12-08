import { Injectable } from "@nestjs/common";
import { UsuarioAutenticado } from "../../seguridad/guards/jwt-auth.guard";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaResponsablesRepository } from "./repositories/guarderia-responsables.repository";
import { GuardarResponsableGuarderiaDto } from "./dto/responsable-guarderia.dto";

@Injectable()
export class GuarderiaResponsablesService {
  constructor(private readonly repository: GuarderiaResponsablesRepository) {}
  listar(beneficiaria: string, ficha: string, filtro: ListaDto, usuario: UsuarioAutenticado) {
    return this.repository.listar(beneficiaria, ficha, filtro, usuario);
  }
  guardar(
    beneficiaria: string,
    ficha: string,
    input: GuardarResponsableGuarderiaDto,
    usuario: UsuarioAutenticado,
    responsable?: string,
  ) {
    return this.repository.guardar(beneficiaria, ficha, input, usuario, responsable);
  }
}
