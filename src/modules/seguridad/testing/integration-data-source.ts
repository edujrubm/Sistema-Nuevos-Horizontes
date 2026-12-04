import { DataSource } from "typeorm";

const BASE_PRUEBAS = "nh_validacion_migraciones_20261129";

export function crearConexionIntegracion(): DataSource {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "La conexión de integración solo está permitida con NODE_ENV=test",
    );
  }

  const password = process.env.NH_TEST_DATABASE_PASSWORD;

  if (!password) {
    throw new Error(
      "Debe configurar NH_TEST_DATABASE_PASSWORD para las pruebas de integración",
    );
  }

  return new DataSource({
    type: "postgres",
    host: "127.0.0.1",
    port: 5433,
    username: "postgres",
    password,
    database: BASE_PRUEBAS,
    synchronize: false,
    logging: false,
  });
}
