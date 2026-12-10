const { ConfigService } = require("@nestjs/config");
const { PDFDocument } = require("pdf-lib");
const { ErrorDemo } = require("./plan.cjs");
const {
  RegistroAreaRepository,
} = require("../../dist/common/registros-area/registro-area.repository");
const {
  DocumentoArea,
} = require("../../dist/modules/documentos/entities/documento-area.entity");
const {
  AreaFormularioEntity,
} = require("../../dist/modules/formularios/shared/entities/formulario-catalogos.entity");
const {
  DescargaAutorizacionRepository,
} = require("../../dist/modules/documentos/repositories/descarga-autorizacion.repository");
const {
  DocumentosRepository,
} = require("../../dist/modules/documentos/repositories/documentos.repository");
const {
  CargaPdfRepository,
} = require("../../dist/modules/documentos/repositories/carga-pdf.repository");
const {
  CargaPdfService,
} = require("../../dist/modules/documentos/carga-pdf.service");
const {
  FormularioAdapterRegistry,
} = require("../../dist/modules/formularios/shared/formulario-adapter.registry");
const {
  FormularioSharedRepository,
} = require("../../dist/modules/formularios/shared/formulario-shared.repository");
const {
  TIPOS_FORMULARIO,
} = require("../../dist/modules/formularios/shared/formulario-tipos");

const TITULO_PDF = "Documento médico sintético B1";
const TIPOS_CONFIRMABLES = [
  "LEGAL",
  "SOCIAL",
  "MEDICINA_MUJER",
  "MEDICINA_ADOLESCENTE",
  "MEDICINA_NINEZ",
];

function detalleSintetico(tipo) {
  const detalle = {
    LEGAL: {
      demandadoNombreDeclarado: "Persona ficticia B1",
      diagnosticoJuridico: "Diagnóstico sintético",
      planTratamiento: "Plan sintético",
      referencia: "Referencia sintética",
      inicioProcesoDescripcion: "Inicio ficticio",
      juzgado: "Juzgado ficticio",
      numeroJuicio: "B1-001",
      juezOficial: "Personal ficticio",
      diligenciamiento: "Diligencia sintética",
    },
    SOCIAL: {
      historiaViolencia: "Historia sintética",
      diagnosticoSocial: "Diagnóstico sintético",
      riesgosIdentificados: "Dato sintético",
      planEliminacionRiesgos: "Plan sintético",
      objetivoGeneral: "Objetivo sintético",
      actividades: "Actividad sintética",
      evaluacion: "Evaluación sintética",
    },
  }[tipo];
  if (detalle) return detalle;
  const medicos = {
    frecuenciaCardiacaLpm: 75,
    frecuenciaRespiratoriaRpm: 18,
    temperaturaC: 36.5,
    tallaCm: 150,
    pesoKg: 50,
    presionSistolicaMmhg: 110,
    presionDiastolicaMmhg: 70,
  };
  const texto = [
    "nombreResponsableDeclarado",
    "motivoConsulta",
    "historiaEnfermedadActual",
    "cabeza",
    "torax",
    "abdomen",
    "extremidades",
    "impresionClinica",
    "tratamiento",
    "laboratoriosExamenes",
    "referencia",
    "proximaCitaIndicaciones",
    "esquemaVacunacion",
    "condicionesNacer",
    "antecedentesPatologicos",
    "examenFisicoGeneral",
    "genitales",
    "antecedentesGinecologicos",
    "antecedentesImportancia",
    "ginecologico",
  ];
  return Object.fromEntries([
    ...texto
      .filter((campo) => Object.hasOwn(TIPOS_FORMULARIO[tipo].campos, campo))
      .map((campo) => [campo, "Dato sintético B1"]),
    ...Object.entries(medicos).filter(([campo]) =>
      Object.hasOwn(TIPOS_FORMULARIO[tipo].campos, campo),
    ),
  ]);
}

async function escenariosPorServicio(data) {
  const motor = new FormularioSharedRepository(
    data,
    new ConfigService(),
    new FormularioAdapterRegistry(),
  );
  const filas = await data.query(
    `SELECT a.id::text,a.tipo,a.estado_codigo AS estado,a.version,f.expediente_id::text,
            u.id_usuario::text,u.id_empleado::text,e.beneficiaria_id::text
     FROM new_horizons.formulario_area a
     JOIN new_horizons.ficha_atencion f ON f.expediente_id=a.expediente_id
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.usuario u ON u.id_usuario=a.capturado_por
     WHERE f.correlativo='SYN-FI-001' AND a.fecha_atencion=TIMESTAMPTZ '2026-01-20 10:00:00-06'
       AND a.tipo=ANY($1) AND left(u.nombre_usuario,3)='qa.'
     ORDER BY a.id`,
    [TIPOS_CONFIRMABLES],
  );
  if (filas.length !== TIPOS_CONFIRMABLES.length)
    throw new ErrorDemo("Faltan borradores del escenario para confirmar.");
  for (const fila of filas) {
    if (fila.estado === "CONFIRMADO") continue;
    const guardado = await motor.actualizar(
      fila.id,
      {
        version: fila.version,
        motivo: "Captura sintética B1",
        detalle: detalleSintetico(fila.tipo),
      },
      fila.id_usuario,
    );
    if (guardado.estado !== "ACTUALIZADO")
      throw new ErrorDemo(
        `No se guardó el escenario sintético de ${fila.tipo}.`,
      );
    const confirmado = await motor.confirmar(
      fila.id,
      guardado.formulario.version,
      "Confirmación sintética B1",
      fila.id_usuario,
    );
    if (
      confirmado.estado !== "CONFIRMADO" ||
      confirmado.formulario.firmadoPorUsuarioId !== fila.id_usuario
    )
      throw new ErrorDemo(
        `No se confirmó la firma del escenario sintético de ${fila.tipo}.`,
      );
  }

  const legal = filas.find((fila) => fila.tipo === "LEGAL");
  const [solicitud] = await data.query(
    "SELECT id_autorizacion FROM new_horizons.autorizacion_modificacion_ficha WHERE formulario_area_id=$1 AND motivo_solicitud=$2",
    [legal.id, "Solicitud de corrección sintética B1"],
  );
  if (!solicitud)
    await motor.solicitarCorreccion(
      legal.id,
      "Solicitud de corrección sintética B1",
      legal.id_usuario,
    );

  const medica = filas.find((fila) => fila.tipo === "MEDICINA_MUJER");
  const [existente] = await data.query(
    "SELECT id FROM new_horizons.documento_area WHERE expediente_id=$1 AND cargado_por=$2 AND nombre_documento=$3",
    [medica.expediente_id, medica.id_usuario, TITULO_PDF],
  );
  if (existente) return;
  const documento = await PDFDocument.create();
  documento
    .addPage()
    .drawText("Documento sintetico para pruebas de rutas B1", {
      x: 40,
      y: 740,
    });
  const buffer = Buffer.from(await documento.save());
  const registros = new RegistroAreaRepository(data);
  const autorizacion = new DescargaAutorizacionRepository(data);
  const documentos = new DocumentosRepository(registros, data, autorizacion);
  const carga = new CargaPdfService(
    new CargaPdfRepository(registros, autorizacion, documentos),
    autorizacion,
  );
  await carga.cargar(
    medica.beneficiaria_id,
    {
      formularioId: medica.id,
      categoria: "Prueba de laboratorio",
      nombreDocumento: TITULO_PDF,
    },
    {
      buffer,
      originalname: "laboratorio-b1.pdf",
      mimetype: "application/pdf",
      size: buffer.length,
    },
    medica,
  );
}

module.exports = {
  escenariosPorServicio,
  entidadesEscenarios: [DocumentoArea, AreaFormularioEntity],
};
