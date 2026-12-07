const path = require("node:path");
const { planInstalacionLimpia } = require("./verificar-migraciones.cjs");

const root = path.resolve(__dirname, "..");
for (const archivo of planInstalacionLimpia(root))
  console.log(path.join(root, "database/migrations", archivo));
