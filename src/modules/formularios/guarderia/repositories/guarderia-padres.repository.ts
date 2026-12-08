import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { ErrorApi } from "../../../../common/errors/error-api";
import { auditedTransaction } from "../../../../common/database/audited-transaction";
import { CASO_REFERIDO_Y_ASIGNADO_SQL, ROLES_VIGENTES_CASO_SQL } from "../../../../common/database/autorizacion-caso-referido";
import { ListaDto } from "../../../../common/dto/pagina.dto";
import { CrearPadreGuarderiaDto, EditarPadreGuarderiaDto } from "../dto/padre-guarderia.dto";

const SELECT_PADRE = `SELECT p.id::text, p.nino_id::text AS "ninoId", p.tipo_vinculo AS "tipoVinculo",
  p.version, p.creado_en AS "creadoEn", p.actualizado_en AS "actualizadoEn",
  d.nombre, d.cui, d.telefono, d.direccion
  FROM new_horizons.padre_nino p JOIN new_horizons.persona_relacionada d ON d.id=p.persona_id`;

@Injectable()
export class GuarderiaPadresRepository {
  constructor(private readonly data: DataSource) {}

  private async contexto(m: EntityManager, beneficiaria: string, nino: string, actorId: string,
    operacion: "inscribir" | "crear" | "editar",
  ) {
    const [autorizado] = await m.query(
      `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$3::bigint")})
       SELECT n.nino_id FROM new_horizons.nino n
       JOIN new_horizons.expediente expediente ON expediente.id_expediente=n.expediente_id
       WHERE n.nino_id=$2::bigint AND n.activo AND expediente.activo
         AND expediente.beneficiaria_id=$1::bigint AND EXISTS (
           SELECT 1 FROM roles
           JOIN new_horizons.tipo_formulario t ON t.codigo='GUARDERIA' AND t.area_id=roles.id_area
           JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
           JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
           JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
           WHERE p.tipo_permisos=$4 AND rec.tipo_recursos=$5 AND ${CASO_REFERIDO_Y_ASIGNADO_SQL}
         ) ${operacion === "inscribir" ? "" : "FOR SHARE OF n, expediente"}`,
      [beneficiaria, nino, actorId, operacion, operacion === "inscribir" ? "datos_infantiles" : "fichas_guarderia"],
    );
    if (!autorizado) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
  }

  listar(beneficiaria: string, nino: string, filtro: ListaDto, actorId: string) {
    return this.data.transaction("REPEATABLE READ", async (m) => {
      await this.contexto(m, beneficiaria, nino, actorId, "inscribir");
      const datos = await m.query(`${SELECT_PADRE} WHERE p.nino_id=$1 ORDER BY p.id LIMIT $2 OFFSET $3`,
        [nino, filtro.limite, (filtro.pagina - 1) * filtro.limite]);
      const [{ total }] = await m.query("SELECT count(*)::integer AS total FROM new_horizons.padre_nino WHERE nino_id=$1", [nino]);
      return { datos, total, pagina: filtro.pagina, limite: filtro.limite };
    });
  }

  crear(beneficiaria: string, nino: string, dto: CrearPadreGuarderiaDto, actorId: string) {
    return auditedTransaction(this.data, "Registro de paternidad desde Guardería", async (m) => {
      await this.contexto(m, beneficiaria, nino, actorId, "crear");
      if (!dto.nombre?.trim()) throw new ErrorApi("DATOS_INVALIDOS", [
        { campo: "nombre", mensaje: "Indica el nombre del padre o utiliza la excepción en la ficha." },
      ]);
      const [persona] = await m.query(
        "INSERT INTO new_horizons.persona_relacionada(nombre,cui,telefono,direccion) VALUES ($1,$2,$3,$4) RETURNING id",
        [dto.nombre, dto.cui ?? null, dto.telefono ?? null, dto.direccion ?? null],
      );
      const [{ id }] = await m.query(
        "INSERT INTO new_horizons.padre_nino(nino_id,tipo_vinculo,persona_id) VALUES ($1,$2,$3) RETURNING id",
        [nino, dto.tipoVinculo, persona.id],
      );
      const [resultado] = await m.query(`${SELECT_PADRE} WHERE p.id=$1`, [id]);
      return resultado;
    }, actorId);
  }

  editar(beneficiaria: string, nino: string, id: string, dto: EditarPadreGuarderiaDto, actorId: string) {
    return auditedTransaction(this.data, dto.motivo, async (m) => {
      await this.contexto(m, beneficiaria, nino, actorId, "editar");
      const [vinculo] = await m.query(
        "SELECT persona_id,version,tipo_vinculo FROM new_horizons.padre_nino WHERE id=$1 AND nino_id=$2 FOR UPDATE",
        [id, nino],
      );
      if (!vinculo) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      if (vinculo.version !== dto.version) throw new ErrorApi("VERSION_DESACTUALIZADA");
      const [actual] = await m.query(
        "SELECT nombre,cui,telefono,direccion FROM new_horizons.persona_relacionada WHERE id=$1 FOR UPDATE",
        [vinculo.persona_id],
      );
      const nombre = dto.nombre === undefined ? actual.nombre : dto.nombre;
      if (!nombre?.trim()) throw new ErrorApi("DATOS_INVALIDOS", [
        { campo: "nombre", mensaje: "Indica el nombre del padre." },
      ]);
      const cui = dto.cui === undefined ? actual.cui : dto.cui;
      const telefono = dto.telefono === undefined ? actual.telefono : dto.telefono;
      const direccion = dto.direccion === undefined ? actual.direccion : dto.direccion;
      const cambiaIdentidad = nombre !== actual.nombre || cui !== actual.cui || telefono !== actual.telefono || direccion !== actual.direccion;
      if (!cambiaIdentidad && dto.tipoVinculo === vinculo.tipo_vinculo)
        throw new ErrorApi("SOLICITUD_SIN_CAMBIOS");
      if (cambiaIdentidad) {
        const [{ compartida }] = await m.query(`SELECT EXISTS (
          SELECT 1 FROM new_horizons.padre_nino WHERE persona_id=$1 AND id<>$2
          UNION ALL SELECT 1 FROM new_horizons.agresor WHERE persona_id=$1
        ) AS compartida`, [vinculo.persona_id, id]);
        if (compartida) throw new ErrorApi("RELACION_INCOMPATIBLE");
        await m.query("UPDATE new_horizons.persona_relacionada SET nombre=$2,cui=$3,telefono=$4,direccion=$5 WHERE id=$1",
          [vinculo.persona_id, nombre, cui, telefono, direccion]);
      }
      await m.query("UPDATE new_horizons.padre_nino SET tipo_vinculo=$2 WHERE id=$1", [id, dto.tipoVinculo]);
      const [resultado] = await m.query(`${SELECT_PADRE} WHERE p.id=$1`, [id]);
      return resultado;
    }, actorId);
  }
}
