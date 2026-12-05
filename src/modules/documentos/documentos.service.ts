import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { ErrorApi } from "../../common/errors/error-api";
import {
  RegistroAreaRepository,
  camel,
} from "../../common/registros-area/registro-area.repository";
import { AmbitoLocalService } from "../../common/registros-area/ambito-local.service";
import { TransicionDto } from "../../common/dto/version.dto";
import { DocumentosRepository } from "./repositories/documentos.repository";
import { DocumentosListaDto } from "./documentos-lista.dto";
@Injectable()
export class DocumentosService {
  constructor(
    readonly repo: RegistroAreaRepository,
    readonly ambito: AmbitoLocalService,
    readonly repository: DocumentosRepository,
  ) {}
  private async comprobar(expedienteId: string, areaId: string) {
    const area = await this.repository.areaNombre(areaId);
    if (!area) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    if (area === "Albergue Temporal") throw new ErrorApi("AREA_NO_AUTORIZADA");
    this.ambito.comprobar(area);
    return { expedienteId, areaId };
  }
  private presentar(d: Record<string, unknown>): Record<string, unknown> {
    // Una lista explícita evita publicar columnas internas o retiradas del esquema.
    const campos = [
      "id",
      "expediente_id",
      "area_id",
      "categoria",
      "mime",
      "tamano_bytes",
      "sha256",
      "version_documento",
      "documento_anterior_id",
      "cargado_por",
      "cargado_en",
      "anulado_en",
      "anulado_por",
      "motivo_anulacion",
      "fecha_documento",
      "descripcion",
      "nombre_documento",
      "version_registro",
      "autor_nombre",
      "motivo_cambio",
    ];
    const publico = Object.fromEntries(
      campos
        .filter((campo) => Object.hasOwn(d, campo))
        .map((campo) => [campo, d[campo]]),
    );
    return { ...camel(publico), estado: d.anulado_en ? "ANULADO" : "VIGENTE" };
  }
  async obtener(id: string) {
    const d = await this.repository.documento(id);
    if (!d) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    await this.comprobar(d.expediente_id, d.area_id);
    return this.presentar({ ...d });
  }
  async contexto(id: string) {
    await this.repo.expediente(id);
    const area = this.ambito.area();
    if (area === "Albergue Temporal") throw new ErrorApi("AREA_NO_AUTORIZADA");
    return {
      ...(await this.repository.contexto(id, area)),
      area,
      capacidades: {
        cargar: true,
        anular: process.env.AREA_TEST_ROL === "COORDINACION",
      },
    };
  }
  async listar(id: string, q: DocumentosListaDto) {
    await this.repo.expediente(id);
    const area = this.ambito.area();
    if (area === "Albergue Temporal") throw new ErrorApi("AREA_NO_AUTORIZADA");
    const result = await this.repository.listar(id, q, area);
    return {
      ...result,
      datos: result.datos.map((d) => this.presentar({ ...d })),
    };
  }
  async versiones(id: string) {
    const d = await this.obtener(id);
    const result = await this.repository.versiones(
      id,
      String(d.expedienteId),
      String(d.areaId),
    );
    return {
      ...result,
      datos: result.datos.map((row: Record<string, unknown>) =>
        this.presentar(row),
      ),
    };
  }
  async anular(id: string, dto: TransicionDto) {
    this.ambito.coordinacion();
    if (!dto.motivo?.trim()) throw new ErrorApi("CAMPO_OBLIGATORIO");
    const d = await this.obtener(id);
    return this.presentar({
      ...(await this.repository.anular(id, dto)),
    });
  }
  async archivo(id: string) {
    const d = await this.repository.documento(id);
    if (!d) throw new ErrorApi("ARCHIVO_NO_ENCONTRADO");
    await this.obtener(id);
    if (d.anulado_en) throw new ErrorApi("DOCUMENTO_ANULADO");
    const root = resolve(
        process.env.DOCUMENTOS_DIR || "test-results/documentos-privados",
      ),
      file = resolve(root, d.objeto_privado),
      rel = relative(root, file);
    if (!rel || rel.startsWith("..") || isAbsolute(rel))
      throw new ErrorApi("INTEGRIDAD_DOCUMENTO_NO_VERIFICADA");
    let bytes: Buffer;
    try {
      const realRoot = await realpath(root),
        realFile = await realpath(file),
        realRel = relative(realRoot, realFile);
      if (!realRel || realRel.startsWith("..") || isAbsolute(realRel))
        throw new ErrorApi("INTEGRIDAD_DOCUMENTO_NO_VERIFICADA");
      const info = await stat(file);
      if (info.size !== Number(d.tamano_bytes) || info.size > 20 * 1024 * 1024)
        throw new ErrorApi("INTEGRIDAD_DOCUMENTO_NO_VERIFICADA");
      bytes = await readFile(file);
    } catch (e) {
      if (e instanceof ErrorApi) throw e;
      if ((e as NodeJS.ErrnoException).code === "ENOENT")
        throw new ErrorApi("ARCHIVO_NO_ENCONTRADO");
      throw new ErrorApi("ALMACENAMIENTO_NO_DISPONIBLE");
    }
    if (createHash("sha256").update(bytes).digest("hex") !== d.sha256)
      throw new ErrorApi("INTEGRIDAD_DOCUMENTO_NO_VERIFICADA");
    return bytes;
  }
}
