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
import { DescargaAutorizacionRepository } from "./repositories/descarga-autorizacion.repository";
import { UsuarioAutenticado } from "../seguridad/guards/jwt-auth.guard";
@Injectable()
export class DocumentosService {
  constructor(
    readonly repo: RegistroAreaRepository,
    readonly ambito: AmbitoLocalService,
    readonly repository: DocumentosRepository,
    readonly descarga: DescargaAutorizacionRepository,
  ) {}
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
  async contexto(id: string, usuario: UsuarioAutenticado) {
    const [autorizados, carga, areas, anulables] = await Promise.all([
      this.descarga.formularios(id, usuario),
      this.descarga.formularios(id, usuario, "gestionar"),
      this.descarga.areas(id, usuario),
      this.descarga.areas(id, usuario, "anular"),
    ]);
    const idsCarga = new Set(carga.map(({ id }) => id));
    const idsConsultables = [...new Set([...autorizados, ...carga].map(({ id }) => id))];
    const contexto = await this.repository.contexto(id, idsConsultables, areas.map(({ id }) => id));
    const confirmada = process.env.FORM_CONFIRMED_STATE_CODE || "CONFIRMADO";
    const formularios = contexto.formularios.map((ficha: { id: string; tipo: string; estadoCodigo: string }) => ({
      ...ficha,
      puedeCargar: idsCarga.has(ficha.id) && (ficha.tipo !== "SOCIAL" || ficha.estadoCodigo === confirmada),
    }));
    return {
      ...contexto,
      formularios,
      area: [...new Set([...autorizados, ...areas, ...carga].map(({ area }) => area))].join(", "),
      capacidades: {
        cargar: formularios.some((ficha: { puedeCargar: boolean }) => ficha.puedeCargar),
        anular: anulables.length > 0,
      },
      areasAnulables: anulables.map(({ id }) => id),
    };
  }
  async listar(id: string, q: DocumentosListaDto, usuario: UsuarioAutenticado) {
    const autorizadas = await this.descarga.areas(id, usuario);
    const result = await this.repository.listar(id, q, autorizadas.map(({ id }) => id));
    return {
      ...result,
      datos: result.datos.map((d) => this.presentar({ ...d })),
    };
  }
  async consultarAutenticado(id: string, usuario: UsuarioAutenticado) {
    await this.descarga.exigir(id, usuario, "consultar");
    const documento = await this.repository.documento(id);
    if (!documento) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    return this.presentar({ ...documento });
  }
  async versionesAutenticadas(id: string, usuario: UsuarioAutenticado) {
    await this.descarga.exigir(id, usuario, "consultar");
    const historial = await this.repository.versiones(id);
    return {
      ...historial,
      datos: historial.datos.map((fila: Record<string, unknown>) => this.presentar(fila)),
    };
  }
  async anular(id: string, dto: TransicionDto, usuario: UsuarioAutenticado) {
    if (!dto.motivo?.trim()) throw new ErrorApi("CAMPO_OBLIGATORIO");
    return this.presentar({
      ...(await this.repository.anular(id, dto, usuario)),
    });
  }
  async archivo(id: string, usuario?: UsuarioAutenticado) {
    if (!usuario) throw new ErrorApi("AREA_NO_AUTORIZADA");
    await this.descarga.exigir(id, usuario);
    const d = await this.repository.documento(id);
    if (!d) throw new ErrorApi("ARCHIVO_NO_ENCONTRADO");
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
