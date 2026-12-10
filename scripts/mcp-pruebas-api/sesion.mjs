const SEGURIDAD = "/api/seguridad/";
const rol = "secretaria";

function contratoToken({ datos }) {
  return (
    typeof datos?.access_token === "string" &&
    typeof datos?.refresh_token === "string" &&
    datos.token_type === "Bearer" &&
    Number.isInteger(datos.expires_in) &&
    datos.expires_in > 0
  );
}

export const SESION_Y_CAPACIDADES = {
  descripcion:
    "Abre, renueva y cierra la misma sesión sintética. Comprueba perfil, capacidades y rechazo posterior al cierre.",
  pasos: [
    {
      ruta: SEGURIDAD + "login",
      metodo: "POST",
      rol,
      estado: 200,
      caso: "inicio con cuenta activa",
      solicitar: (cliente) => cliente.ingresar(rol),
      comprobar(obs, contexto) {
        contexto.ingreso = contratoToken(obs);
        return contexto.ingreso;
      },
    },
    {
      ruta: SEGURIDAD + "renovar-token",
      metodo: "POST",
      rol,
      estado: 200,
      caso: "renovación de la sesión abierta",
      solicitar: (cliente, contexto) =>
        contexto.ingreso ? cliente.renovar(rol) : undefined,
      comprobar: contratoToken,
    },
    {
      ruta: SEGURIDAD + "perfil",
      rol,
      estado: 200,
      caso: "identidad de la cuenta de sesión",
      solicitar: (cliente, contexto) =>
        contexto.ingreso
          ? cliente.consultar("GET", SEGURIDAD + "perfil", rol)
          : undefined,
      comprobar: ({ datos }) => datos?.usuario?.tipo_rol === rol,
    },
    {
      ruta: SEGURIDAD + "capacidades",
      rol,
      estado: 200,
      caso: "capacidad efectiva de alta de Secretaría",
      solicitar: (cliente, contexto) =>
        contexto.ingreso
          ? cliente.consultar("GET", SEGURIDAD + "capacidades", rol)
          : undefined,
      comprobar: ({ datos }) =>
        datos?.alcance === "ASIGNACIONES_VIGENTES" &&
        datos.capacidades?.some(
          ({ accion, recurso }) =>
            accion === "crear" && recurso === "ficha_inicial",
        ),
    },
    {
      ruta: SEGURIDAD + "logout",
      metodo: "POST",
      rol,
      estado: 200,
      caso: "cierre de la sesión renovada",
      solicitar: (cliente, contexto) =>
        contexto.ingreso ? cliente.cerrarSesion(rol) : undefined,
      comprobar: (_, contexto) => {
        contexto.cierre = true;
        return true;
      },
    },
    {
      ruta: SEGURIDAD + "perfil",
      rol,
      estado: 401,
      codigo: "AUTENTICACION_REQUERIDA",
      caso: "denegación con el JWT de la sesión cerrada",
      solicitar: (cliente, contexto) =>
        contexto.cierre
          ? cliente.consultar("GET", SEGURIDAD + "perfil", rol)
          : undefined,
    },
  ],
};
