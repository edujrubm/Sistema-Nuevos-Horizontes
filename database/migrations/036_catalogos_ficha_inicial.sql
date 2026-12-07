-- Catálogos institucionales de ficha inicial. No crea relaciones de captura.
BEGIN;

CREATE TABLE new_horizons.idioma_atencion (
  idioma_atencion_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(80) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

CREATE TABLE new_horizons.estado_migratorio (
  estado_migratorio_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(50) NOT NULL UNIQUE,
  nombre varchar(150) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

CREATE TABLE new_horizons.tipo_discapacidad (
  tipo_discapacidad_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

CREATE TABLE new_horizons.situacion_socioeconomica (
  situacion_socioeconomica_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(40) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

CREATE TABLE new_horizons.motivo_consulta (
  motivo_consulta_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(50) NOT NULL UNIQUE,
  nombre varchar(180) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

CREATE TABLE new_horizons.origen_referencia (
  origen_referencia_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(60) NOT NULL UNIQUE,
  nombre varchar(180) NOT NULL UNIQUE,
  categoria varchar(20) NOT NULL CHECK (categoria IN ('INSTITUCION','OTRO_MEDIO')),
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

-- Es exclusivo de la ficha inicial: no sustituye parentesco, usado también
-- por familiares declarados de otros módulos.
CREATE TABLE new_horizons.relacion_agresor (
  relacion_agresor_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(50) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

INSERT INTO new_horizons.idioma_atencion(codigo,nombre,orden) VALUES
  ('ACHI','Achí',1),('AKATECO','Akateco',2),('AWAKATEKO','Awakateko',3),
  ('CHALCHITEKO','Chalchiteko',4),('CHORTI','Ch’orti’',5),('CHUJ','Chuj',6),
  ('ITZA','Itza’',7),('IXIL','Ixil',8),('JAKALTECO_POPTI','Jakalteco (Popti’)',9),
  ('KAQCHIKEL','Kaqchikel',10),('KICHE','K’iche’',11),('MAM','Mam',12),
  ('MOPAN','Mopan',13),('POCOMAM','Pocomam',14),('POQOMCHI','Poqomchi’',15),
  ('QANJOBAL','Q’anjob’al',16),('QEQCHI','Q’eqchi’',17),('SAKAPULTECO','Sakapulteco',18),
  ('SIPAKAPENSE','Sipakapense',19),('TZUTUJIL','Tz’utujil',20),('USPANTEKO','Uspanteko',21),
  ('ESPANOL','Español',22);

INSERT INTO new_horizons.estado_migratorio(codigo,nombre,orden) VALUES
  ('MIGRANTE','Migrante',1),('REFUGIADA','Refugiada',2),('DESPLAZADA','Desplazada',3),
  ('SIN_VULNERABILIDAD_IDENTIFICADA','Sin condiciones de vulnerabilidad identificada',4);

INSERT INTO new_horizons.tipo_discapacidad(codigo,nombre,orden) VALUES
  ('FISICA','Discapacidad física',1),('VISUAL','Discapacidad visual',2),
  ('AUDITIVA','Discapacidad auditiva',3),('INTELECTUAL','Discapacidad intelectual',4),
  ('OTRA','Otra discapacidad',5);

INSERT INTO new_horizons.situacion_socioeconomica(codigo,nombre,orden) VALUES
  ('INGRESOS_PROPIOS','Con ingresos propios',1),('SIN_INGRESOS_PROPIOS','Sin ingresos propios',2),
  ('INGRESOS_FORMALES','Ingresos formales',3),('INGRESOS_INFORMALES','Ingresos informales',4),
  ('OTROS_INGRESOS','Otros ingresos',5);

INSERT INTO new_horizons.motivo_consulta(codigo,nombre,orden) VALUES
  ('ORIENTACION','Orientación',1),('PENSION_ALIMENTICIA','Pensión alimenticia',2),
  ('VIOLENCIA_CONTRA_MUJER','Violencia contra la mujer',3),
  ('PATERNIDAD_FILIACION_EXTRAMATRIMONIAL','Paternidad de filiación extramatrimonial',4),
  ('VIOLENCIA_INTRAFAMILIAR','Violencia intrafamiliar',5),('ATENCION_PSICOLOGICA','Atención psicológica',6),
  ('DELITO_VIOLACION','Delito de violación',7),('ATENCION_PSICOLOGICA_HIJO','Atención psicológica para su hija o hijo',8),
  ('CONSULTA_MEDICA','Consulta médica',9),('RECONOCIMIENTO_HIJO','Reconocimiento de hija o hijo',10),
  ('TENTATIVA_FEMICIDIO','Tentativa de femicidio',11),('FEMICIDIO','Femicidio',12),('DIVORCIO','Divorcio',13);

INSERT INTO new_horizons.origen_referencia(codigo,nombre,categoria,orden) VALUES
  ('JUZGADO_NINEZ','Juzgado de la Niñez','INSTITUCION',1),('JUZGADO_PAZ','Juzgado de paz','INSTITUCION',2),
  ('JUZGADO_FAMILIA','Juzgado de Familia','INSTITUCION',3),('JUZGADOS_FEMICIDIO','Juzgados de femicidios','INSTITUCION',4),
  ('OTROS_JUZGADOS','Otros Juzgados','INSTITUCION',5),('OFICINA_MP','Oficina del MP','INSTITUCION',6),
  ('OFICINA_ATENCION_VICTIMA','Oficina de Atención a la víctima','INSTITUCION',7),('MINISTERIO_TRABAJO','Ministerio de trabajo','INSTITUCION',8),
  ('PNC','PNC','INSTITUCION',9),('PGN','PGN','INSTITUCION',10),('CENTRO_SALUD','Centro de Salud','INSTITUCION',11),
  ('DEMI','DEMI','INSTITUCION',12),('DMM','DMM','INSTITUCION',13),('CAIMUS','CAIMUS','INSTITUCION',14),
  ('PDH','PDH','INSTITUCION',15),('DEFENSA_PUBLICA_PENAL','Defensa Pública Penal','INSTITUCION',16),
  ('BUFETE_POPULAR','Bufete Popular','INSTITUCION',17),('CONAPREVI','CONAPREVI','INSTITUCION',18),
  ('HOSPITAL','Hospital','INSTITUCION',19),('APROFAM','APROFAM','INSTITUCION',20),('ASCAN','ASCAN','INSTITUCION',21),
  ('AMUTED','AMUTED','INSTITUCION',22),('RENAP','Renap','INSTITUCION',23),
  ('INSTITUTO_CIENCIAS_PENALES','Instituto de Ciencias Penales Guatemalteco','INSTITUCION',24),
  ('AMISTADES','Amistades','OTRO_MEDIO',25),('FAMILIARES','Familiares','OTRO_MEDIO',26),
  ('SOBREVIVIENTE','Sobreviviente','OTRO_MEDIO',27),('GRUPOS_MUJERES','Grupos de Mujeres','OTRO_MEDIO',28),
  ('CONSEJO_ADOPCIONES','Consejo Nacional de Adopciones','OTRO_MEDIO',29),('OTRAS_ONG','Otras ONG','OTRO_MEDIO',30),
  ('MEDIOS_COMUNICACION','Medios de comunicación','OTRO_MEDIO',31),('INSTITUTO_VICTIMA','Instituto de la Víctima','OTRO_MEDIO',32);

INSERT INTO new_horizons.relacion_agresor(codigo,nombre,orden) VALUES
  ('ESPOSO','Esposo',1),('EX_ESPOSO','Ex esposo',2),('COMPANERO','Compañero',3),('EX_COMPANERO','Ex compañero',4),
  ('NOVIO','Novio',5),('EX_NOVIO','Ex novio',6),('CONVIVIENTE','Conviviente',7),('EX_CONVIVIENTE','Ex conviviente',8),
  ('CONCUNO','Concuño',9),('SUEGRO','Suegro',10),('VECINO','Vecino',11),('JEFE','Jefe',12),
  ('AMIGO','Amigo',13),('CONOCIDO','Conocido',14),('MAESTRO','Maestro',15),('PADRE','Padre',16),
  ('PADRASTRO','Padrastro',17),('PRIMO','Primo',18),('HERMANO','Hermano',19),('HERMANA','Hermana',20),
  ('HERMANASTRO','Hermanastro',21),('HIJO','Hijo',22),('HIJA','Hija',23),('SOBRINO','Sobrino',24),
  ('CUNADO','Cuñado',25),('TIO','Tío',26),('YERNO','Yerno',27),('ABUELO','Abuelo',28),('OTRA','Otra relación',29);

INSERT INTO new_horizons.estado_civil(nombre)
SELECT nombre FROM (VALUES ('Casada'),('Divorciada'),('Separada'),('Soltera'),('Unida'),('Viuda')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.estado_civil x WHERE x.nombre=v.nombre);
INSERT INTO new_horizons.etnia(nombre)
SELECT nombre FROM (VALUES ('Maya'),('Mestiza'),('Garífuna'),('Xinca'),('Otra')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.etnia x WHERE x.nombre=v.nombre);
INSERT INTO new_horizons.nivel_estudio(nombre)
SELECT nombre FROM (VALUES ('Sin escolaridad'),('Primaria incompleta'),('Primaria completa'),('Secundaria incompleta'),('Secundaria completa'),('Diversificado incompleto'),('Diversificado completo'),('Universidad incompleta'),('Universidad completa'),('Otros')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.nivel_estudio x WHERE x.nombre=v.nombre);
INSERT INTO new_horizons.estado_estudio(nombre)
SELECT nombre FROM (VALUES ('Sí'),('No')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.estado_estudio x WHERE x.nombre=v.nombre);

INSERT INTO new_horizons.ocupacion(nombre)
SELECT nombre FROM (VALUES
  ('Trabajo de casa no remunerado'),('Comerciante'),('Trabajo de casa particular'),('Supervisora'),('Mesera'),('Vendedora'),('Cocinera'),('Niñera'),('Tortillera'),('Bordadora'),('Tejedora'),('Inspectora Microbus'),('Comadrona'),('Conserje'),('Agricultora'),('Dependiente de Mostrador'),('Costurería / modista'),('Misionera'),('Estilista'),('MTS'),('Agente PNC'),('Estudiante'),('Maestra'),('Perita Contadora'),('Médica'),('Administradora de Empresas'),('Secretaria Oficinista'),('Enfermera'),('Licenciada'),('Licenciada en trabajo social'),('Ingeniera agronoma'),('Asesora de ventas'),('Psicóloga'),('Profesional en Maestría'),('Procuradora juridica')
) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.ocupacion x WHERE x.nombre=v.nombre);

INSERT INTO new_horizons.tipo_violencia(tipo)
SELECT tipo FROM (VALUES ('Física'),('Psicológica'),('Verbal'),('Económica'),('Sexual'),('Patrimonial'),('Violación sexual'),('Laboral'),('Amenaza de muerte'),('Otra')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.tipo_violencia x WHERE x.tipo=v.tipo);

INSERT INTO new_horizons.situacion_riesgo(nombre)
SELECT nombre FROM (VALUES ('Vive con quien agrede'),('La golpea frecuentemente'),('Hospitalización por agresión'),('Consumo de alcohol o drogas'),('Se encuentra embarazada'),('Se ha separado de la pareja'),('Participa en agrupaciones ilícitas'),('Otra situación')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.situacion_riesgo x WHERE x.nombre=v.nombre);

INSERT INTO new_horizons.objeto_agresor(nombre)
SELECT nombre FROM (VALUES ('Manos'),('Pies'),('Arma blanca'),('Brazos'),('Arma de fuego'),('Objeto'),('Todas'),('Otra')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.objeto_agresor x WHERE x.nombre=v.nombre);

INSERT INTO new_horizons.referencia_interna(tipo)
SELECT tipo FROM (VALUES ('Área Social'),('Área Psicológica'),('Área Médica'),('Área Legal'),('Albergue'),('Guardería')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.referencia_interna x WHERE x.tipo=v.tipo);

INSERT INTO new_horizons.referencia_externa(tipo)
SELECT tipo FROM (VALUES ('Juzgado de familia'),('Juzgado de paz'),('Juzgado de femicidio'),('Ministerio de Trabajo'),('Ministerio Público'),('DEMI'),('Bufete popular'),('Centro de Salud'),('PNC'),('Hospital Nacional'),('Bufete de psicología'),('PGN'),('ASCAN'),('Patronato del Diabético'),('RENAP'),('PDH'),('Juzgado de niñez y adolescencia'),('GGM'),('Consulado de México'),('INACIF'),('Centro educativo'),('CAIMUS'),('DMM')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.referencia_externa x WHERE x.tipo=v.tipo);

COMMIT;


