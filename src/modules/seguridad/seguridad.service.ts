import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { randomUUID } from "node:crypto";

import { CambiarContrasenaDto } from "./dto/cambiar-contrasena.dto";
import { CrearUsuarioDto } from "./dto/crear-usuario.dto";
import { LoginDto } from "./dto/login.dto";
import { SesionesRepository } from "./repositories/sesiones.repository";
import { UsuariosSeguridadRepository } from "./repositories/usuarios-seguridad.repository";

const DURACION_SESION_SEGUNDOS = 900;

/** Orquesta autenticación y administración sin ejecutar persistencia directa. */
@Injectable()
export class SeguridadService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usuarios: UsuariosSeguridadRepository,
    private readonly sesiones: SesionesRepository,
  ) {}

  async login(datos: LoginDto) {
    const credencialesInvalidas = new UnauthorizedException(
      "Usuario o contraseña incorrectos",
    );
    const usuario = await this.usuarios.usuarioPorNombre(datos.nombre_usuario);
    if (!usuario?.activo) throw credencialesInvalidas;

    try {
      if (!(await argon2.verify(usuario.contrasena_hash, datos.contrasena)))
        throw credencialesInvalidas;
    } catch (error) {
      if (error === credencialesInvalidas) throw error;
      throw credencialesInvalidas;
    }

    const empleado = await this.usuarios.empleadoPorId(usuario.id_empleado);
    if (!empleado?.rol_id)
      throw new UnauthorizedException("La cuenta no tiene un rol habilitado");
    const rol = await this.usuarios.rolPorId(empleado.rol_id);
    if (!rol)
      throw new UnauthorizedException("La cuenta no tiene un rol habilitado");

    const sesionId = randomUUID();
    const access_token = await this.sesiones.crearConToken(
      sesionId,
      usuario.id_usuario,
      () =>
        this.jwtService.signAsync(
          {
            sub: usuario.id_usuario,
            empleado_id: empleado.id_empleado,
            sid: sesionId,
          },
          { expiresIn: DURACION_SESION_SEGUNDOS },
        ),
    );
    return {
      access_token,
      token_type: "Bearer" as const,
      expires_in: DURACION_SESION_SEGUNDOS,
      debe_cambiar_contrasena: usuario.debe_cambiar_contrasena,
      usuario: {
        id_usuario: usuario.id_usuario,
        nombre_usuario: usuario.nombre_usuario,
        empleado: {
          id_empleado: empleado.id_empleado,
          nombre: empleado.nombre,
        },
        rol: {
          id_rol: rol.id_rol,
          tipo_rol: rol.tipo_rol,
          id_area: rol.id_area,
        },
      },
    };
  }

  async logout(usuarioId: string, sesionId: string) {
    if (!(await this.sesiones.revocarActual(usuarioId, sesionId)))
      throw new UnauthorizedException("La sesión ya no está vigente");
    return { mensaje: "Sesión cerrada correctamente" };
  }

  async desactivarUsuario(usuarioObjetivoId: string, administradorId: string) {
    if (usuarioObjetivoId === administradorId)
      throw new BadRequestException("No puede desactivar su propia cuenta");
    const resultado = await this.usuarios.desactivar(
      usuarioObjetivoId,
      administradorId,
    );
    if (resultado === "NO_EXISTE")
      throw new NotFoundException("El usuario indicado no existe");
    if (resultado === "YA_INACTIVO")
      throw new BadRequestException("El usuario ya se encuentra desactivado");
    return {
      mensaje: "Usuario desactivado correctamente",
      usuarioId: usuarioObjetivoId,
    };
  }

  async reactivarUsuario(usuarioObjetivoId: string, administradorId: string) {
    const resultado = await this.usuarios.reactivar(
      usuarioObjetivoId,
      administradorId,
    );
    if (resultado === "NO_EXISTE")
      throw new NotFoundException("El usuario indicado no existe");
    if (resultado === "YA_ACTIVO")
      throw new BadRequestException("El usuario ya se encuentra activo");
    return {
      mensaje: "Usuario reactivado correctamente",
      usuarioId: usuarioObjetivoId,
    };
  }

  async crearUsuario(datos: CrearUsuarioDto, administradorId: string) {
    const contrasenaHash = await argon2.hash(datos.contrasena, {
      type: argon2.argon2id,
    });
    try {
      const resultado = await this.usuarios.crear(
        {
          empleadoId: datos.id_empleado,
          nombreUsuario: datos.nombre_usuario,
          contrasenaHash,
        },
        administradorId,
      );
      if (resultado.estado === "EMPLEADO_NO_EXISTE")
        throw new NotFoundException("El empleado indicado no existe");
      if (resultado.estado === "EMPLEADO_SIN_ROL")
        throw new BadRequestException("El empleado no tiene un rol asignado");
      if (resultado.estado === "CUENTA_EXISTENTE")
        throw new ConflictException(
          "El nombre de usuario o el empleado ya tiene una cuenta registrada",
        );
      return {
        mensaje: "Usuario creado correctamente",
        usuario: {
          id_usuario: resultado.usuario.id_usuario,
          nombre_usuario: resultado.usuario.nombre_usuario,
          id_empleado: resultado.usuario.id_empleado,
          activo: resultado.usuario.activo,
          rol_id: resultado.rolId,
        },
      };
    } catch (error: unknown) {
      const codigo =
        (error as { driverError?: { code?: string }; code?: string })
          ?.driverError?.code ?? (error as { code?: string })?.code;
      if (codigo === "23505")
        throw new ConflictException(
          "El nombre de usuario o el empleado ya tiene una cuenta registrada",
        );
      throw error;
    }
  }

  async cambiarContrasena(usuarioId: string, datos: CambiarContrasenaDto) {
    if (datos.contrasena_nueva !== datos.confirmar_contrasena)
      throw new BadRequestException(
        "La confirmación de la contraseña no coincide",
      );
    if (datos.contrasena_actual === datos.contrasena_nueva)
      throw new BadRequestException(
        "La nueva contraseña debe ser diferente de la actual",
      );

    const actualizada = await this.usuarios.cambiarContrasena(
      usuarioId,
      async (hashActual) => {
        let valida = false;
        try {
          valida = await argon2.verify(hashActual, datos.contrasena_actual);
        } catch {
          throw new UnauthorizedException(
            "No se pudo validar la contraseña actual",
          );
        }
        if (!valida)
          throw new UnauthorizedException("La contraseña actual es incorrecta");
        return argon2.hash(datos.contrasena_nueva, { type: argon2.argon2id });
      },
    );
    if (!actualizada)
      throw new UnauthorizedException("La cuenta no está disponible");
    return {
      mensaje:
        "Contraseña actualizada correctamente. Inicie sesión nuevamente.",
    };
  }
}
