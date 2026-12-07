import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { Usuario } from "../entities/usuario.entity";
import { SesionesRepository } from "./sesiones.repository";

export type ResultadoEstadoUsuario =
  "ACTUALIZADO" | "NO_EXISTE" | "YA_ACTIVO" | "YA_INACTIVO";

export type ResultadoCrearUsuario =
  | { estado: "EMPLEADO_NO_EXISTE" }
  | { estado: "EMPLEADO_SIN_ROL" }
  | { estado: "CUENTA_EXISTENTE" }
  | { estado: "CREADO"; usuario: Usuario; rolId: string };

/** Persistencia de cuentas y operaciones administrativas auditadas. */
@Injectable()
export class UsuariosSeguridadRepository {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sesiones: SesionesRepository,
  ) {}

  usuarioPorNombre(nombreUsuario: string) {
    return this.dataSource
      .getRepository(Usuario)
      .findOne({ where: { nombre_usuario: nombreUsuario } });
  }

  usuarioPorId(id: string) {
    return this.dataSource
      .getRepository(Usuario)
      .findOne({ where: { id_usuario: id } });
  }

  empleadoPorId(id: string) {
    return this.dataSource
      .getRepository(Empleado)
      .findOne({ where: { id_empleado: id } });
  }

  rolPorId(id: string) {
    return this.dataSource
      .getRepository(Rol)
      .findOne({ where: { id_rol: id } });
  }

  desactivar(usuarioId: string, administradorId: string) {
    return this.cambiarEstado(usuarioId, administradorId, false);
  }

  reactivar(usuarioId: string, administradorId: string) {
    return this.cambiarEstado(usuarioId, administradorId, true);
  }

  private async cambiarEstado(
    usuarioId: string,
    administradorId: string,
    activo: boolean,
  ): Promise<ResultadoEstadoUsuario> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Usuario);
      const usuario = await repository.findOne({
        where: { id_usuario: usuarioId },
        lock: { mode: "pessimistic_write" },
      });
      if (!usuario) return "NO_EXISTE";
      if (usuario.activo === activo)
        return activo ? "YA_ACTIVO" : "YA_INACTIVO";

      const motivo = activo
        ? "Reactivación administrativa de usuario"
        : "Desactivación administrativa de usuario";
      await this.contextoAuditoria(manager, administradorId, motivo);
      await repository
        .createQueryBuilder()
        .update()
        .set(
          activo
            ? { activo: true, desactivado_en: null, desactivado_por: null }
            : {
                activo: false,
                desactivado_en: () => "CURRENT_TIMESTAMP",
                desactivado_por: administradorId,
              },
        )
        .where({ id_usuario: usuarioId })
        .execute();
      await this.sesiones.revocarTodas(usuarioId, manager);
      return "ACTUALIZADO";
    });
  }

  async crear(
    entrada: {
      empleadoId: string;
      nombreUsuario: string;
      contrasenaHash: string;
    },
    administradorId: string,
  ): Promise<ResultadoCrearUsuario> {
    return this.dataSource.transaction(async (manager) => {
      const empleado = await manager.getRepository(Empleado).findOne({
        where: { id_empleado: entrada.empleadoId },
      });
      if (!empleado) return { estado: "EMPLEADO_NO_EXISTE" };
      if (!empleado.rol_id) return { estado: "EMPLEADO_SIN_ROL" };

      const usuarios = manager.getRepository(Usuario);
      const existe = await usuarios.exists({
        where: [
          { id_empleado: entrada.empleadoId },
          { nombre_usuario: entrada.nombreUsuario },
        ],
      });
      if (existe) return { estado: "CUENTA_EXISTENTE" };

      await this.contextoAuditoria(
        manager,
        administradorId,
        "Creación administrativa de usuario",
      );
      const usuario = await usuarios.save({
        nombre_usuario: entrada.nombreUsuario,
        contrasena_hash: entrada.contrasenaHash,
        id_empleado: entrada.empleadoId,
        activo: true,
      });
      const [rol] = await manager.query<Array<{ areaId: string | null }>>(
        `SELECT id_area::text AS "areaId"
         FROM new_horizons.rol WHERE id_rol=$1::bigint`,
        [empleado.rol_id],
      );
      await manager.query(
        `INSERT INTO new_horizons.usuario_rol_asignacion
          (usuario_id,rol_id,area_id,es_principal,asignado_por,motivo)
         VALUES($1::bigint,$2::bigint,$3::bigint,true,$4::bigint,
                'Rol principal asignado al crear la cuenta')`,
        [
          usuario.id_usuario,
          empleado.rol_id,
          rol?.areaId ?? null,
          administradorId,
        ],
      );
      return { estado: "CREADO", usuario, rolId: empleado.rol_id };
    });
  }

  cambiarContrasena(
    usuarioId: string,
    prepararHash: (hashActual: string) => Promise<string>,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const usuario = await usuarios.findOne({
        where: { id_usuario: usuarioId, activo: true },
        lock: { mode: "pessimistic_write" },
      });
      if (!usuario) return false;

      const nuevoHash = await prepararHash(usuario.contrasena_hash);
      await usuarios.update(
        { id_usuario: usuarioId, activo: true },
        { contrasena_hash: nuevoHash, debe_cambiar_contrasena: false },
      );
      await this.sesiones.revocarTodas(usuarioId, manager);
      await manager.query(
        `INSERT INTO new_horizons.revision_registro
          (tabla,registro_id,operacion,anterior,nuevo,actor_id,motivo)
         VALUES ('usuario',$1,'CAMBIO_CONTRASENA',NULL,
           jsonb_build_object('sesiones_revocadas',true),$2::bigint,
           'Cambio de contraseña realizado por el usuario')`,
        [usuarioId, usuarioId],
      );
      return true;
    });
  }

  restablecerContrasena(
    usuarioId: string,
    administradorId: string,
    contrasenaHash: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const usuario = await usuarios.findOne({
        where: { id_usuario: usuarioId },
        lock: { mode: "pessimistic_write" },
      });
      if (!usuario) return false;
      await this.contextoAuditoria(
        manager,
        administradorId,
        "Restablecimiento administrativo de contraseña",
      );
      await usuarios.update(
        { id_usuario: usuarioId },
        {
          contrasena_hash: contrasenaHash,
          debe_cambiar_contrasena: true,
        },
      );
      await this.sesiones.revocarTodas(usuarioId, manager);
      await manager.query(
        `INSERT INTO new_horizons.revision_registro
          (tabla,registro_id,operacion,anterior,nuevo,actor_id,motivo)
         VALUES ('usuario',$1,'RESTABLECER_ACCESO',NULL,
           jsonb_build_object('sesiones_revocadas',true,'cambio_obligatorio',true),
           $2::bigint,'Restablecimiento administrativo de contraseña')`,
        [usuarioId, administradorId],
      );
      return true;
    });
  }

  private contextoAuditoria(
    manager: EntityManager,
    actorId: string,
    motivo: string,
  ) {
    return manager.query(
      `SELECT set_config('new_horizons.actor_id',$1,true),
              set_config('new_horizons.motivo',$2,true)`,
      [actorId, motivo],
    );
  }
}
