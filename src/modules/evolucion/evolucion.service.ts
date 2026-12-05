import { Injectable } from "@nestjs/common";

import { ListaDto } from "../../common/dto/pagina.dto";
import { ErrorApi } from "../../common/errors/error-api";
import { AmbitoLocalService } from "../../common/registros-area/ambito-local.service";
import {
  CorregirEntradaDto,
  CrearEntradaDto,
  EvolucionListaDto,
} from "./dto/entrada-evolutiva.dto";
import { EvolucionRepository } from "./evolucion.repository";

/** Orquesta la hoja evolutiva sin ejecutar consultas de persistencia. */
@Injectable()
export class EvolucionService {
  constructor(
    private readonly repository: EvolucionRepository,
    private readonly ambito: AmbitoLocalService,
  ) {}

  async evolucion(beneficiariaId: string, filtro: EvolucionListaDto) {
    const nombreArea = this.ambito.area();
    this.ambito.comprobar(nombreArea, filtro.area);
    const expediente =
      await this.repository.expedienteDeBeneficiaria(beneficiariaId);
    const area = await this.repository.areaPorNombre(nombreArea);
    if (!expediente || !area) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    if (
      filtro.hijoId &&
      !(await this.repository.ninoDelExpediente(filtro.hijoId, expediente.id))
    )
      throw new ErrorApi("REGISTRO_NO_ENCONTRADO");

    const resultado = await this.repository.listar(
      expediente.id,
      area.id,
      filtro.hijoId,
      filtro.pagina,
      filtro.limite,
    );
    return {
      datos: resultado.datos,
      pagina: filtro.pagina,
      limite: filtro.limite,
      total: resultado.total,
    };
  }

  /** Registra la acción en el expediente y área vigentes, sin depender de una ficha. */
  async crearEntrada(beneficiariaId: string, entrada: CrearEntradaDto) {
    const nombreArea = this.ambito.area();
    return this.repository.transaction(
      "Nueva entrada evolutiva",
      async (manager, actor) => {
        const expediente = await this.repository.expedienteDeBeneficiaria(
          beneficiariaId,
          manager,
        );
        const area = await this.repository.areaPorNombre(nombreArea, manager);
        if (!expediente || !area) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
        this.ambito.comprobar(area.nombre ?? "");

        const tipoAccion = await this.repository.tipoAccionActivo(
          entrada.tipoAccionCodigo,
          manager,
        );
        if (!tipoAccion)
          throw new ErrorApi("DATOS_INVALIDOS", [
            {
              campo: "tipoAccionCodigo",
              mensaje: "Selecciona un tipo de acción activo.",
            },
          ]);
        if (
          entrada.hijoId &&
          !(await this.repository.ninoDelExpediente(
            entrada.hijoId,
            expediente.id,
            manager,
          ))
        )
          throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
        if (
          !(await this.repository.profesionalExiste(
            entrada.profesionalId,
            manager,
          ))
        )
          throw new ErrorApi("DATOS_INVALIDOS", [
            {
              campo: "profesionalId",
              mensaje: "El profesional seleccionado no existe.",
            },
          ]);

        return this.repository.crear(manager, {
          expedienteId: expediente.id,
          areaId: area.id,
          ninoId: entrada.hijoId ?? null,
          tipoAccionEvolutivaId: tipoAccion.id,
          accion: entrada.accion,
          contenido: entrada.contenido,
          fechaAtencion: entrada.fechaAtencion,
          profesionalId: entrada.profesionalId,
          capturadoPor: actor,
          planSeguimiento: entrada.planSeguimiento ?? null,
          resultado: entrada.resultado ?? null,
        });
      },
    );
  }

  /** Corrige campos editables sin permitir trasladar la entrada o cambiar su autoría. */
  async corregirEntrada(id: string, cambio: CorregirEntradaDto) {
    const campos = [
      "accion",
      "contenido",
      "fechaAtencion",
      "profesionalId",
      "planSeguimiento",
      "resultado",
    ] as const;
    const presentes = campos.filter((campo) => cambio[campo] !== undefined);
    if (!presentes.length) throw new ErrorApi("SOLICITUD_SIN_CAMBIOS");
    const nulosInvalidos = presentes.filter(
      (campo) =>
        cambio[campo] === null &&
        campo !== "planSeguimiento" &&
        campo !== "resultado",
    );
    if (nulosInvalidos.length)
      throw new ErrorApi(
        "DATOS_INVALIDOS",
        nulosInvalidos.map((campo) => ({
          campo,
          mensaje: "Este campo obligatorio no admite un valor nulo.",
        })),
      );

    return this.repository.transaction(cambio.motivo, async (manager) => {
      const entrada = await this.repository.entrada(id, manager, true);
      if (!entrada) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      const area = await this.repository.areaPorId(entrada.areaId, manager);
      if (!area) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      this.ambito.comprobar(area.nombre ?? "");
      if (entrada.version !== cambio.version)
        throw new ErrorApi("VERSION_DESACTUALIZADA");
      if (
        cambio.profesionalId &&
        !(await this.repository.profesionalExiste(
          cambio.profesionalId,
          manager,
        ))
      )
        throw new ErrorApi("DATOS_INVALIDOS", [
          {
            campo: "profesionalId",
            mensaje: "El profesional seleccionado no existe.",
          },
        ]);

      if (cambio.accion !== undefined) entrada.accion = cambio.accion;
      if (cambio.contenido !== undefined) entrada.contenido = cambio.contenido;
      if (cambio.fechaAtencion !== undefined)
        entrada.fechaAtencion = new Date(cambio.fechaAtencion);
      if (cambio.profesionalId !== undefined)
        entrada.profesionalId = cambio.profesionalId;
      if (cambio.planSeguimiento !== undefined)
        entrada.planSeguimiento = cambio.planSeguimiento;
      if (cambio.resultado !== undefined) entrada.resultado = cambio.resultado;
      entrada.motivoCambio = cambio.motivo;
      return this.repository.actualizar(manager, entrada);
    });
  }

  async revisiones(id: string, filtro: ListaDto) {
    this.ambito.coordinacion();
    const entrada = await this.repository.entrada(id);
    if (!entrada) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    const area = await this.repository.areaPorId(entrada.areaId);
    if (!area) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    this.ambito.comprobar(area.nombre ?? "");
    const resultado = await this.repository.revisiones(id, filtro);
    const campos = [
      "accion",
      "contenido",
      "plan_seguimiento",
      "resultado",
      "fecha_atencion",
      "profesional_id",
    ];
    return {
      datos: resultado.filas.map((fila) => {
        const anterior = fila.anterior as Record<string, unknown> | null;
        const nuevo = fila.nuevo as Record<string, unknown>;
        return {
          id: fila.id,
          operacion: fila.operacion,
          autor: {
            usuarioId: fila.actor_id,
            nombre: fila.autor_nombre ?? fila.nombre_usuario,
          },
          fecha: fila.registrado_en,
          motivo: fila.motivo,
          cambios: campos
            .filter(
              (campo) =>
                (fila.operacion === "INSERT" && nuevo?.[campo] != null) ||
                JSON.stringify(anterior?.[campo] ?? null) !==
                  JSON.stringify(nuevo?.[campo] ?? null),
            )
            .map((campo) => ({
              campo: campo.replace(/_([a-z])/g, (_, letra: string) =>
                letra.toUpperCase(),
              ),
              antes: anterior?.[campo] ?? null,
              despues: nuevo?.[campo] ?? null,
            })),
        };
      }),
      pagina: filtro.pagina,
      limite: filtro.limite,
      total: resultado.total,
    };
  }

  async tiposAccion() {
    return { data: await this.repository.tiposAccion() };
  }
}
