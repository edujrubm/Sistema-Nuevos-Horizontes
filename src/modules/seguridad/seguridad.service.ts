import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
import { AutorizacionRepository } from "./repositories/autorizacion.repository";
import type { UsuarioAutenticado } from "./guards/jwt-auth.guard";
import { MatrizAccesoRepository } from "./repositories/matriz-acceso.repository";
import {
  AsignarExpedienteDto,
  AsignarRolDto,
  RestablecerContrasenaDto,
} from "./dto/asignacion-acceso.dto";

const DURACION_SESION_SEGUNDOS = 900;

/** Orquesta autenticación y administración sin ejecutar persistencia directa. */
@Injectable()
export class SeguridadService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usuarios: UsuariosSeguridadRepository,
    private readonly sesiones: SesionesRepository,
    private readonly autorizacion: AutorizacionRepository,
    private readonly matriz: MatrizAccesoRepository,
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
    if (!empleado)
      throw new UnauthorizedException("La cuenta no tiene un rol habilitado");
    const asignaciones = await this.autorizacion.asignacionesVigentes(
      usuario.id_usuario,
    );
    const principal =
      asignaciones.find((asignacion) => asignacion.esPrincipal) ??
      asignaciones[0];
    if (!principal)
      throw new UnauthorizedException("La cuenta no tiene un rol habilitado");
    const permisos = await this.autorizacion.permisosVigentes(
      usuario.id_usuario,
    );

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
          id_rol: principal.rolId,
          tipo_rol: principal.tipoRol,
          id_area: principal.areaId,
        },
        asignaciones,
        permisos,
      },
    };
  }

  async perfil(usuario: UsuarioAutenticado) {
    return {
      mensaje: "Autenticación correcta",
      usuario: {
        ...usuario,
        permisos: await this.autorizacion.permisosVigentes(usuario.id_usuario),
      },
    };
  }

  catalogoRoles() {
    return this.matriz.catalogoRoles();
  }

  asignacionesUsuario(usuarioId: string) {
    return this.matriz.asignacionesUsuario(usuarioId);
  }

  async asignarRol(
    usuarioId: string,
    entrada: AsignarRolDto,
    administradorId: string,
  ) {
    const resultado = await this.matriz.asignarRol(
      usuarioId,
      entrada,
      administradorId,
    );
    if (resultado.estado === "USUARIO_NO_EXISTE")
      throw new NotFoundException("El usuario indicado no existe");
    if (resultado.estado === "ROL_NO_EXISTE")
      throw new NotFoundException("El rol indicado no existe");
    if (resultado.estado === "AREA_NO_EXISTE")
      throw new NotFoundException("El área indicada no existe");
    if (resultado.estado === "AMBITO_INVALIDO")
      throw new BadRequestException(
        "El ámbito no corresponde al rol seleccionado",
      );
    if (resultado.estado === "VIGENCIA_REQUERIDA")
      throw new BadRequestException(
        "Los roles de digitalización requieren fecha de vencimiento",
      );
    if (resultado.estado === "VIGENCIA_INVALIDA")
      throw new BadRequestException("La fecha de vencimiento debe ser futura");
    if (resultado.estado === "PRINCIPAL_EXISTENTE")
      throw new ConflictException("La cuenta ya tiene un rol principal activo");
    if (resultado.estado === "ASIGNACION_EXISTENTE")
      throw new ConflictException("La asignación indicada ya está vigente");
    return {
      mensaje: "Rol asignado correctamente",
      asignacionId: resultado.id,
    };
  }

  async revocarRol(
    asignacionId: string,
    administradorId: string,
    motivo: string,
  ) {
    const resultado = await this.matriz.revocarRol(
      asignacionId,
      administradorId,
      motivo,
    );
    if (resultado === "NO_EXISTE")
      throw new NotFoundException("La asignación indicada no existe");
    if (resultado === "YA_REVOCADA")
      throw new BadRequestException("La asignación ya fue revocada");
    return { mensaje: "Asignación revocada correctamente" };
  }

  async asignarExpediente(
    expedienteId: string,
    entrada: AsignarExpedienteDto,
    coordinadorId: string,
  ) {
    if (!(await this.autorizacion.coordinaArea(coordinadorId, entrada.areaId)))
      throw new ForbiddenException("La cuenta no coordina el área indicada");
    const resultado = await this.matriz.asignarExpediente(
      expedienteId,
      entrada,
      coordinadorId,
    );
    if (resultado.estado === "REFERENCIA_INVALIDA")
      throw new NotFoundException(
        "El expediente, profesional o área indicados no existen",
      );
    if (resultado.estado === "DERIVACION_INVALIDA")
      throw new BadRequestException(
        "La derivación no pertenece al expediente indicado",
      );
    if (resultado.estado === "ASIGNACION_EXISTENTE")
      throw new ConflictException(
        "La profesional ya tiene una asignación vigente en este caso",
      );
    return {
      mensaje: "Profesional asignada al expediente",
      asignacionId: resultado.id,
    };
  }

  async restablecerContrasena(
    usuarioId: string,
    administradorId: string,
    entrada: RestablecerContrasenaDto,
  ) {
    if (entrada.contrasenaTemporal !== entrada.confirmarContrasena)
      throw new BadRequestException(
        "La confirmación de la contraseña no coincide",
      );
    const hash = await argon2.hash(entrada.contrasenaTemporal, {
      type: argon2.argon2id,
    });
    if (
      !(await this.usuarios.restablecerContrasena(
        usuarioId,
        administradorId,
        hash,
      ))
    )
      throw new NotFoundException("El usuario indicado no existe");
    return {
      mensaje:
        "Acceso restablecido. La cuenta deberá cambiar la contraseña al ingresar.",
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
