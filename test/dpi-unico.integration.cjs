const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// Esquema mínimo para verificar exclusivamente el índice de 047, sin datos reales.
test("047: permite pasaportes y corrección, rechaza un segundo DPI", () => {
  const migracion = fs.readFileSync(
    path.join(
      __dirname,
      "../database/migrations/047_dpi_unico_beneficiaria.sql",
    ),
    "utf8",
  );
  const sql = `
    CREATE SCHEMA new_horizons;
    CREATE TABLE new_horizons.documento_identificacion_beneficiaria (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      beneficiaria_id bigint NOT NULL, tipo_documento text NOT NULL, numero text NOT NULL
    );
    ${migracion}
    INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
      VALUES (1,'DPI_CUI','1234567890123'),(1,'PASAPORTE','A123'),(1,'PASAPORTE','B456'),(2,'DPI_CUI','9999999999999');
    UPDATE new_horizons.documento_identificacion_beneficiaria SET numero='1111111111111'
      WHERE beneficiaria_id=1 AND tipo_documento='DPI_CUI';
    DO $$ BEGIN
      BEGIN
        INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
          VALUES (1,'DPI_CUI','2222222222222');
        RAISE EXCEPTION 'Se aceptó un segundo DPI';
      EXCEPTION WHEN unique_violation THEN NULL; END;
      BEGIN
        UPDATE new_horizons.documento_identificacion_beneficiaria SET tipo_documento='DPI_CUI'
          WHERE beneficiaria_id=1 AND numero='A123';
        RAISE EXCEPTION 'Se aceptó convertir otro documento en un segundo DPI';
      EXCEPTION WHEN unique_violation THEN NULL; END;
      IF (SELECT count(*) FROM new_horizons.documento_identificacion_beneficiaria)<>4 THEN
        RAISE EXCEPTION 'Se modificaron documentos inesperadamente';
      END IF;
    END $$;
    SELECT 'DPI_UNICO_OK';
    DROP INDEX new_horizons.ux_documento_dpi_beneficiaria;
    INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
      VALUES (1,'DPI_CUI','2222222222222');
    \\set ON_ERROR_STOP off
    ${migracion}
    \\set ON_ERROR_STOP on
    DO $$ BEGIN
      IF to_regclass('new_horizons.ux_documento_dpi_beneficiaria') IS NOT NULL
        OR (SELECT count(*) FROM new_horizons.documento_identificacion_beneficiaria)<>5 THEN
        RAISE EXCEPTION 'La migración no conservó los duplicados para conciliación';
      END IF;
    END $$;
    SELECT 'DUPLICADOS_CONSERVADOS_OK';
  `;
  const resultado = spawnSync(
    "docker",
    [
      "run",
      "--rm",
      "--network",
      "none",
      "-i",
      "-e",
      "POSTGRES_HOST_AUTH_METHOD=trust",
      "postgres:16-alpine",
      "sh",
      "-c",
      'docker-entrypoint.sh postgres >/tmp/postgres.log 2>&1 & servidor=$!; for intento in $(seq 1 60); do if pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then psql -h 127.0.0.1 -U postgres -v ON_ERROR_STOP=1; resultado=$?; kill "$servidor"; wait "$servidor"; exit "$resultado"; fi; sleep 0.25; done; cat /tmp/postgres.log; exit 1',
    ],
    { input: sql, encoding: "utf8", timeout: 45000 },
  );
  assert.equal(
    resultado.status,
    0,
    `${resultado.error || ""}\n${resultado.stdout}\n${resultado.stderr}`,
  );
  assert.match(resultado.stdout, /DPI_UNICO_OK/);
  assert.match(resultado.stdout, /DUPLICADOS_CONSERVADOS_OK/);
  assert.match(resultado.stderr, /se requiere conciliación previa/);
});
