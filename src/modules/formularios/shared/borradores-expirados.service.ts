import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BorradoresExpiradosRepository } from "./borradores-expirados.repository";

const INTERVALO_REVISION_MS = 60 * 60 * 1000;
const MOTIVO_DESCARTE =
  "Descarte automático: borrador sin actividad durante 24 horas";

/** Descarta de forma lógica los formularios que no se retomaron en 24 horas. */
@Injectable()
export class BorradoresExpiradosService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(BorradoresExpiradosService.name);
  private temporizador?: NodeJS.Timeout;

  constructor(
    private readonly repository: BorradoresExpiradosRepository,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.descartarVencidos();
    this.temporizador = setInterval(() => {
      void this.descartarVencidos();
    }, INTERVALO_REVISION_MS);
    this.temporizador.unref();
  }

  onModuleDestroy() {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  async descartarVencidos() {
    const borrador = this.config.get<string>(
      "FORM_DRAFT_STATE_CODE",
      "BORRADOR",
    );
    const descartado = this.config.get<string>(
      "FORM_DISCARDED_STATE_CODE",
      "DESCARTADO",
    );
    const usuario = this.config.get<string>(
      "AUDIT_ACTOR_USERNAME",
      "actor_pruebas_persona1",
    );

    try {
      const filas = await this.repository.descartar(
        usuario,
        borrador,
        descartado,
        MOTIVO_DESCARTE,
      );

      if (filas.length > 0)
        this.logger.log(`Se descartaron ${filas.length} borradores vencidos.`);
      return filas.length;
    } catch (error) {
      this.logger.error("No fue posible descartar borradores vencidos.", error);
      return 0;
    }
  }
}
