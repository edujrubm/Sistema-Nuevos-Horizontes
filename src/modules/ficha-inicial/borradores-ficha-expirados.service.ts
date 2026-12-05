import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BorradoresFichaExpiradosRepository } from "./repositories/borradores-ficha-expirados.repository";

const INTERVALO_REVISION_MS = 60 * 60 * 1000;
const MOTIVO_DESCARTE =
  "Descarte automático: borrador de ficha inicial sin actividad durante 7 días";

@Injectable()
export class BorradoresFichaExpiradosService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(BorradoresFichaExpiradosService.name);
  private temporizador?: NodeJS.Timeout;

  constructor(
    private readonly repository: BorradoresFichaExpiradosRepository,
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
    const usuario = this.config.get<string>(
      "AUDIT_ACTOR_USERNAME",
      "actor_pruebas_persona1",
    );
    try {
      const filas = await this.repository.descartar(usuario, MOTIVO_DESCARTE);
      if (filas.length > 0)
        this.logger.log(
          `Se descartaron ${filas.length} borradores de ficha inicial vencidos.`,
        );
      return filas.length;
    } catch (error) {
      this.logger.error(
        "No fue posible descartar borradores vencidos de ficha inicial.",
        error,
      );
      return 0;
    }
  }
}
