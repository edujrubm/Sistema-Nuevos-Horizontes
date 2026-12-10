import { SeguridadModule } from "../seguridad/seguridad.module";
import {
  EstadoCivilFicha,
  EtniaFicha,
  OcupacionFicha,
  EscolaridadFicha,
  DuracionAgresionFicha,
} from "./entities/demografia-ficha.entity";
import { Module } from "@nestjs/common";
import {
  IdiomaFicha,
  EstadoMigratorioFicha,
  FotoIdentificacionFicha,
  FotoCategoriaFicha,
} from "./entities/identificacion-ficha.entity";
import {
  PersonaAgresora,
  AgresorFichaPerfil,
  AgresionFicha,
  RelacionAgresorFicha,
  ReferenciaFicha,
  ReferenciaInternaFicha,
  ReferenciaExternaFicha,
  OrigenReferenciaFicha,
} from "./entities/agresores-referencias.entity";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BeneficiariasModule } from "../beneficiarias/beneficiarias.module";

import { FichaInicialEntity } from "./entities/ficha-inicial.entity";
import { FichaSeccionEntity } from "./entities/ficha-seccion.entity";
import { MotivoConsultaEntity } from "./entities/motivo-consulta.entity";
import {
  DiscapacidadFoto,
  SocioeconomicaFicha,
  TipoDiscapacidadFicha,
  TipoSocioeconomicaFicha,
  AcompananteInicial,
  ParentescoAcompanante,
} from "./entities/relaciones-sociales.entity";
import { MotivoConsultaFichaEntity } from "./entities/motivo-consulta-ficha.entity";
import {
  ViolenciaFicha,
  ObjetoFicha,
  RiesgoFicha,
  TipoViolencia,
  TipoObjeto,
  TipoRiesgo,
  ViolenciaOtra,
  ObjetoOtro,
  RiesgoOtro,
} from "./entities/selecciones-ficha.entity";
import { FichaInicialController } from "./ficha-inicial.controller";
import { FichaInicialService } from "./ficha-inicial.service";
import { FichaInicialRepository } from "./repositories/ficha-inicial.repository";

@Module({
  imports: [
    SeguridadModule,
    TypeOrmModule.forFeature([
      FichaInicialEntity,
      EstadoCivilFicha,
      EtniaFicha,
      OcupacionFicha,
      EscolaridadFicha,
      DuracionAgresionFicha,
      IdiomaFicha,
      EstadoMigratorioFicha,
      FotoIdentificacionFicha,
      FotoCategoriaFicha,
      PersonaAgresora,
      AgresorFichaPerfil,
      AgresionFicha,
      RelacionAgresorFicha,
      ReferenciaFicha,
      ReferenciaInternaFicha,
      ReferenciaExternaFicha,
      OrigenReferenciaFicha,
      FichaSeccionEntity,
      MotivoConsultaEntity,
      DiscapacidadFoto,
      SocioeconomicaFicha,
      TipoDiscapacidadFicha,
      TipoSocioeconomicaFicha,
      AcompananteInicial,
      ParentescoAcompanante,
      MotivoConsultaFichaEntity,
      ViolenciaFicha,
      ObjetoFicha,
      RiesgoFicha,
      TipoViolencia,
      TipoObjeto,
      TipoRiesgo,
      ViolenciaOtra,
      ObjetoOtro,
      RiesgoOtro,
    ]),
    BeneficiariasModule,
  ],
  controllers: [FichaInicialController],
  providers: [
    FichaInicialService,
    FichaInicialRepository,
    // El descarte automático se registra al integrar el actor autorizado (D-16).
  ],
})
export class FichaInicialModule {}
