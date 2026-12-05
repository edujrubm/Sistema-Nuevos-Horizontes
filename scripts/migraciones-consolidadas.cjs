const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const manifest = require("../database/migrations/manifest.json");

const root = path.resolve(__dirname, "..");
const temporales = new Map();
const directorioTemporal = fs.mkdtempSync(
  path.join(os.tmpdir(), "new-horizons-migraciones-"),
);

const indiceComponentes = new Map();
for (const migracion of manifest.migraciones) {
  for (const componente of migracion.componentes ?? []) {
    indiceComponentes.set(componente.archivo, migracion.archivo);
  }
}

/** Extrae un componente sólo para ensayar transiciones históricas en bases desechables. */
function rutaComponente(archivo) {
  if (temporales.has(archivo)) return temporales.get(archivo);
  const consolidado = indiceComponentes.get(archivo);
  if (!consolidado)
    throw new Error(`No existe el componente histórico ${archivo}.`);
  const contenido = fs.readFileSync(
    path.join(root, "database/migrations", consolidado),
    "utf8",
  );
  const marcador = `-- ===== Origen histórico: ${archivo} =====\n`;
  const inicio = contenido.indexOf(marcador);
  if (inicio < 0)
    throw new Error(`El consolidado ${consolidado} no contiene ${archivo}.`);
  const desde = inicio + marcador.length;
  const siguiente = contenido.indexOf("\n-- ===== Origen histórico:", desde);
  const sql = contenido.slice(desde, siguiente < 0 ? undefined : siguiente);
  const destino = path.join(directorioTemporal, archivo);
  fs.writeFileSync(destino, sql.trimEnd() + "\n");
  temporales.set(archivo, destino);
  return destino;
}

/** Reconstruye el orden anterior para las pruebas específicas de conciliación. */
function rutasAntesDe(limiteExclusivo) {
  const activasPrevias = manifest.migraciones
    .filter(({ archivo }) => Number(archivo.slice(0, 3)) < 28)
    .map(({ archivo }) => path.join("database/migrations", archivo));
  const componentes = [...indiceComponentes.keys()]
    .filter((archivo) => archivo < limiteExclusivo)
    .sort()
    .map(rutaComponente);
  return [...activasPrevias, ...componentes];
}

process.once("exit", () => {
  fs.rmSync(directorioTemporal, { recursive: true, force: true });
});

module.exports = { rutaComponente, rutasAntesDe };
