-- Catálogos aprobados en 023, 026, 040 y 044; ejecutar una vez en instalación vacía.
-- La ocupación ambigua no se incluye como opción nueva (decisión de ocupaciones).
BEGIN;
INSERT INTO new_horizons.parentesco_acompanante(codigo,nombre) VALUES
  ('MADRE','Madre'),('PADRE','Padre'),('ABUELA','Abuela'),('ABUELO','Abuelo'),
  ('HERMANA','Hermana'),('HERMANO','Hermano'),('TIA','Tía'),('TIO','Tío'),('OTRO','Otro');
-- Reproduce los tipos y áreas existentes, sin depender de identificadores numéricos.
INSERT INTO new_horizons.area (nombre_area)
VALUES ('Psicología'), ('Trabajo Social'), ('Medicina'), ('Legal'), ('Guardería'), ('Albergue Temporal');

INSERT INTO new_horizons.tipo_formulario (codigo, area_id, descripcion)
SELECT tipos.codigo, area.id_area, tipos.descripcion
FROM (VALUES
  ('PSICOLOGIA_MUJER', 'Psicología', 'psicologia_mujer'),
  ('PSICOLOGIA_NINEZ', 'Psicología', 'psicologia_ninez'),
  ('SOCIAL', 'Trabajo Social', 'ficha_social'),
  ('MEDICINA_NINEZ', 'Medicina', 'consulta_medica'),
  ('MEDICINA_ADOLESCENTE', 'Medicina', 'consulta_medica'),
  ('MEDICINA_MUJER', 'Medicina', 'consulta_medica'),
  ('LEGAL', 'Legal', 'ficha_legal'),
  ('REFERENCIA_LEGAL', 'Legal', 'referencia_legal'),
  ('GUARDERIA', 'Guardería', 'ficha_guarderia')
) AS tipos(codigo, nombre_area, descripcion)
JOIN new_horizons.area AS area ON area.nombre_area = tipos.nombre_area;

INSERT INTO new_horizons.estado_formulario (codigo, descripcion) VALUES
  ('BORRADOR', 'BORRADOR'),
  ('CONFIRMADO', 'CONFIRMADO'),
  ('DESCARTADO', 'Borrador descartado de forma lógica')
ON CONFLICT (codigo) DO NOTHING;
INSERT INTO new_horizons.duracion_agresion(nombre,descripcion,codigo,orden) VALUES
  ('Varios días','La agresión ocurrió durante varios días.','VARIOS_DIAS',1),
  ('Varios meses','La agresión ocurrió durante varios meses.','VARIOS_MESES',2),
  ('Varios años','La agresión ocurrió durante varios años.','VARIOS_ANIOS',3),
  ('Otro','Duración distinta que debe detallarse en la ficha.','OTRO',4);
INSERT INTO new_horizons.pais(nombre)
SELECT 'Guatemala'
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.pais WHERE lower(nombre)=lower('Guatemala'));

WITH datos(codigo,nombre) AS (VALUES
  (1,'Guatemala'),
  (2,'El Progreso'),
  (3,'Sacatepéquez'),
  (4,'Chimaltenango'),
  (5,'Escuintla'),
  (6,'Santa Rosa'),
  (7,'Sololá'),
  (8,'Totonicapán'),
  (9,'Quetzaltenango'),
  (10,'Suchitepéquez'),
  (11,'Retalhuleu'),
  (12,'San Marcos'),
  (13,'Huehuetenango'),
  (14,'Quiché'),
  (15,'Baja Verapaz'),
  (16,'Alta Verapaz'),
  (17,'Petén'),
  (18,'Izabal'),
  (19,'Zacapa'),
  (20,'Chiquimula'),
  (21,'Jalapa'),
  (22,'Jutiapa')
)
INSERT INTO new_horizons.departamento(nombre,pais_id)
SELECT d.nombre,p.pais_id FROM datos d
JOIN new_horizons.pais p ON lower(p.nombre)=lower('Guatemala')
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.departamento x WHERE x.pais_id=p.pais_id AND lower(x.nombre)=lower(d.nombre));

WITH datos(codigo,nombre) AS (VALUES
  (101,'Guatemala'),
  (102,'Santa Catarina Pinula'),
  (103,'San José Pinula'),
  (104,'San José del Golfo'),
  (105,'Palencia'),
  (106,'Chinautla'),
  (107,'San Pedro Ayampuc'),
  (108,'Mixco'),
  (109,'San Pedro Sacatepéquez'),
  (110,'San Juan Sacatepéquez'),
  (111,'San Raymundo'),
  (112,'Chuarrancho'),
  (113,'Fraijanes'),
  (114,'Amatitlán'),
  (115,'Villa Nueva'),
  (116,'Villa Canales'),
  (117,'San Miguel Petapa'),
  (201,'Guastatoya'),
  (202,'Morazán'),
  (203,'San Agustín Acasaguastlán'),
  (204,'San Cristobal Acasaguastlán'),
  (205,'El Jícaro'),
  (206,'Sansare'),
  (207,'Sanarate'),
  (208,'San Antonio la Paz'),
  (301,'Antigua Guatemala'),
  (302,'Jocotenango'),
  (303,'Pastores'),
  (304,'Sumpango'),
  (305,'Santo Domingo Xenacoj'),
  (306,'Santiago Sacatepéquez'),
  (307,'San Bartolomé Milpas Altas'),
  (308,'San Lucas Sacatepéquez'),
  (309,'Santa Lucía Milpas Altas'),
  (310,'Magdalena Milpas Altas'),
  (311,'Santa María de Jesús'),
  (312,'Ciudad Vieja'),
  (313,'San Miguel Dueñas'),
  (314,'Alotenango'),
  (315,'San Antonio Aguas Calientes'),
  (316,'Santa Catarina Barahona'),
  (401,'Chimaltenango'),
  (402,'San José Poaquil'),
  (403,'San Martín Jilotepeque'),
  (404,'San Juan Comalapa'),
  (405,'Santa Apolonia'),
  (406,'Tecpán Guatemala'),
  (407,'Patzún'),
  (408,'Pochuta'),
  (409,'Patzicía'),
  (410,'Santa Cruz Balanyá'),
  (411,'Acatenango'),
  (412,'Yepocapa'),
  (413,'San Andrés Itzapa'),
  (414,'Parramos'),
  (415,'Zaragoza'),
  (416,'El Tejar'),
  (501,'Escuintla'),
  (502,'Santa Lucía Cotzumalguapa'),
  (503,'La Democracia'),
  (504,'Siquinalá'),
  (505,'Masagua'),
  (506,'Tiquisate'),
  (507,'La Gomera'),
  (508,'Guanagazapa'),
  (509,'San José'),
  (510,'Iztapa'),
  (511,'Palín'),
  (512,'San Vicente Pacaya'),
  (513,'Nueva Concepción'),
  (514,'Sipacate'),
  (601,'Cuilapa'),
  (602,'Barberena'),
  (603,'Santa Rosa de Lima'),
  (604,'Casillas'),
  (605,'San Rafael Las Flores'),
  (606,'Oratorio'),
  (607,'San Juan Tecuaco'),
  (608,'Chiquimulilla'),
  (609,'Taxisco'),
  (610,'Santa María Ixhuatán'),
  (611,'Guazacapán'),
  (612,'Santa Cruz Naranjo'),
  (613,'Pueblo Nuevo Viñas'),
  (614,'Nueva Santa Rosa'),
  (701,'Sololá'),
  (702,'San José Chacayá'),
  (703,'Santa María Visitación'),
  (704,'Santa Lucía Utatlán'),
  (705,'Nahualá'),
  (706,'Santa Catalina Ixtahuacán'),
  (707,'Santa Clara La Laguna'),
  (708,'Concepción'),
  (709,'San Andres Semetabaj'),
  (710,'Panajachel'),
  (711,'Santa Catarina Palopó'),
  (712,'San Antonio Palopó'),
  (713,'San Lucas Tolimán'),
  (714,'Santa Cruz La Laguna'),
  (715,'San Pablo La Laguna'),
  (716,'San Marcos La Laguna'),
  (717,'San Juan La Laguna'),
  (718,'San Pedro La Laguna'),
  (719,'Santiago Atitlán'),
  (801,'Totonicapán'),
  (802,'San Cristóbal Totonicapán'),
  (803,'San Francisco el Alto'),
  (804,'San Andrés Xecul'),
  (805,'Momostenango'),
  (806,'Santa María Chiquimula'),
  (807,'Santa Lucía la Reforma'),
  (808,'San Bartolo Aguas Calientes'),
  (901,'Quetzaltenango'),
  (902,'Salcajá'),
  (903,'Olintepeque'),
  (904,'San Carlos Sija'),
  (905,'Sibilia'),
  (906,'Cabricán'),
  (907,'Cajolá'),
  (908,'San Miguel Siguilá'),
  (909,'San Juan Ostuncalco'),
  (910,'San Mateo'),
  (911,'Concepción Chiquirichapa'),
  (912,'San Martín Sacatepéquez'),
  (913,'Almolonga'),
  (914,'Cantel'),
  (915,'Huitán'),
  (916,'Zunil'),
  (917,'Colomba'),
  (918,'San Francisco la Unión'),
  (919,'El Palmar'),
  (920,'Coatepeque'),
  (921,'Génova'),
  (922,'Flores Costa Cuca'),
  (923,'La Esperanza'),
  (924,'Palestina de los Altos'),
  (1001,'Mazatenango'),
  (1002,'Cuyotenango'),
  (1003,'San Francisco Zapotitlán'),
  (1004,'San Bernardino'),
  (1005,'San José El Ídolo'),
  (1006,'Santo Domingo Suchitepéquez'),
  (1007,'San Lorenzo'),
  (1008,'Samayac'),
  (1009,'San Pablo Jocopilas'),
  (1010,'San Antonio Suchitepéquez'),
  (1011,'San Miguel Panán'),
  (1012,'San Gabriel'),
  (1013,'Chicacao'),
  (1014,'Patulul'),
  (1015,'Santa Bárbara'),
  (1016,'San Juan Bautista'),
  (1017,'Santo Tomás la Unión'),
  (1018,'Zunilito'),
  (1019,'Pueblo Nuevo'),
  (1020,'Río Bravo'),
  (1021,'San José La Máquina'),
  (1101,'Retalhuleu'),
  (1102,'San Sebastián'),
  (1103,'Santa Cruz Muluá'),
  (1104,'San Martín Zapotitlán'),
  (1105,'San Felipe'),
  (1106,'San Andrés Villa Seca'),
  (1107,'Champerico'),
  (1108,'Nuevo San Carlos'),
  (1109,'El Asintal'),
  (1201,'San Marcos'),
  (1202,'San Pedro Sacatepéquez'),
  (1203,'San Antonio Sacatepéquez'),
  (1204,'Comitancillo'),
  (1205,'San Miguel Ixtahuacán'),
  (1206,'Concepción Tutuapa'),
  (1207,'Tacaná'),
  (1208,'Sibinal'),
  (1209,'Tajumulco'),
  (1210,'Tejutla'),
  (1211,'San Rafael Pie de La Cuesta'),
  (1212,'Nuevo Progreso'),
  (1213,'El Tumbador'),
  (1214,'El Rodeo'),
  (1215,'Malacatán'),
  (1216,'Catarina'),
  (1217,'Ayutla'),
  (1218,'Ocós'),
  (1219,'San Pablo'),
  (1220,'El Quetzal'),
  (1221,'La Reforma'),
  (1222,'Pajapita'),
  (1223,'Ixchiguán'),
  (1224,'San José Ojetenam'),
  (1225,'San Cristóbal Cucho'),
  (1226,'Sipacapa'),
  (1227,'Esquipulas Palo Gordo'),
  (1228,'Río Blanco'),
  (1229,'San Lorenzo'),
  (1230,'La Blanca'),
  (1301,'Huehuetenango'),
  (1302,'Chiantla'),
  (1303,'Malacatancito'),
  (1304,'Cuilco'),
  (1305,'Nentón'),
  (1306,'San Pedro Necta'),
  (1307,'Jacaltenango'),
  (1308,'Soloma'),
  (1309,'San Ildefonso Ixtahuacán'),
  (1310,'Santa Bárbara'),
  (1311,'La Libertad'),
  (1312,'La Democracia'),
  (1313,'San Miguel Acatán'),
  (1314,'San Rafael la Independencia'),
  (1315,'Todos Santos Cuchumatán'),
  (1316,'San Juan Atitán'),
  (1317,'Santa Eulalia'),
  (1318,'San Mateo Ixtatán'),
  (1319,'Colotenango'),
  (1320,'San Sebastián Huehuetenango'),
  (1321,'Tectitán'),
  (1322,'Concepción'),
  (1323,'San Juan Ixcoy'),
  (1324,'San Antonio Huista'),
  (1325,'San Sebastián Coatán'),
  (1326,'Santa Cruz Barillas'),
  (1327,'Aguacatán'),
  (1328,'San Rafael Petzal'),
  (1329,'San Gaspar Ixchil'),
  (1330,'Santiago Chimaltenango'),
  (1331,'Santa Ana Huista'),
  (1332,'Unión Cantinil'),
  (1333,'Petatán'),
  (1401,'Santa Cruz del Quiché'),
  (1402,'Chiché'),
  (1403,'Chinique'),
  (1404,'Zacualpa'),
  (1405,'Chajul'),
  (1406,'Chichicastenango'),
  (1407,'Patzité'),
  (1408,'San Antonio Ilotenango'),
  (1409,'San Pedro Jocopilas'),
  (1410,'Cunén'),
  (1411,'San Juan Cotzal'),
  (1412,'Joyabaj'),
  (1413,'Nebaj'),
  (1414,'San Andrés Sajcabajá'),
  (1415,'Uspantán'),
  (1416,'Sacapulas'),
  (1417,'San Bartolomé Jocotenango'),
  (1418,'Canillá'),
  (1419,'Chicamán'),
  (1420,'Ixcán'),
  (1421,'Pachalum'),
  (1501,'Salamá'),
  (1502,'San Miguel Chicaj'),
  (1503,'Rabinal'),
  (1504,'Cubulco'),
  (1505,'Granados'),
  (1506,'El Chol'),
  (1507,'San Jerónimo'),
  (1508,'Purulhá'),
  (1601,'Cobán'),
  (1602,'Santa Cruz Verapaz'),
  (1603,'San Cristóbal Verapaz'),
  (1604,'Tactic'),
  (1605,'Tamahú'),
  (1606,'Tucurú'),
  (1607,'Panzós'),
  (1608,'Senahú'),
  (1609,'San Pedro Carchá'),
  (1610,'San Juan Chamelco'),
  (1611,'Lanquín'),
  (1612,'Cahabón'),
  (1613,'Chisec'),
  (1614,'Chahal'),
  (1615,'Fray Bartolomé de las Casas'),
  (1616,'Santa Catarina la Tinta'),
  (1617,'Raxruhá'),
  (1701,'Flores'),
  (1702,'San José'),
  (1703,'San Benito'),
  (1704,'San Andrés'),
  (1705,'La Libertad'),
  (1706,'San Francisco'),
  (1707,'Santa Ana'),
  (1708,'Dolores'),
  (1709,'San Luis'),
  (1710,'Sayaxché'),
  (1711,'Melchor de Mencos'),
  (1712,'Poptún'),
  (1713,'Las Cruces'),
  (1714,'El Chal'),
  (1801,'Puerto Barrios'),
  (1802,'Livingston'),
  (1803,'El Estor'),
  (1804,'Morales'),
  (1805,'Los Amates'),
  (1901,'Zacapa'),
  (1902,'Estanzuela'),
  (1903,'Rio Hondo'),
  (1904,'Gualán'),
  (1905,'Teculután'),
  (1906,'Usumatlán'),
  (1907,'Cabañas'),
  (1908,'San Diego'),
  (1909,'La Unión'),
  (1910,'Huité'),
  (1911,'San Jorge'),
  (2001,'Chiquimula'),
  (2002,'San José La Arada'),
  (2003,'San Juan Ermita'),
  (2004,'Jocotán'),
  (2005,'Camotán'),
  (2006,'Olopa'),
  (2007,'Esquipulas'),
  (2008,'Concepción Las Minas'),
  (2009,'Quezaltepeque'),
  (2010,'San Jacinto'),
  (2011,'Ipala'),
  (2101,'Jalapa'),
  (2102,'San Pedro Pinula'),
  (2103,'San Luis Jilotepeque'),
  (2104,'San Manuel Chaparrón'),
  (2105,'San Carlos Alzatate'),
  (2106,'Monjas'),
  (2107,'Mataquescuintla'),
  (2201,'Jutiapa'),
  (2202,'El Progreso'),
  (2203,'Santa Catarina Mita'),
  (2204,'Agua Blanca'),
  (2205,'Asunción Mita'),
  (2206,'Yupiltepeque'),
  (2207,'Atescatempa'),
  (2208,'Jerez'),
  (2209,'El Adelanto'),
  (2210,'Zapotitlán'),
  (2211,'Comapa'),
  (2212,'Jalpatagua'),
  (2213,'Conguaco'),
  (2214,'Moyuta'),
  (2215,'Pasaco'),
  (2216,'San José Acatempa'),
  (2217,'Quesada')
)
INSERT INTO new_horizons.municipio(nombre,departamento_id)
SELECT d.nombre,dep.departamento_id FROM datos d
JOIN new_horizons.pais p ON lower(p.nombre)=lower('Guatemala')
JOIN new_horizons.departamento dep ON dep.pais_id=p.pais_id AND lower(dep.nombre)=lower((ARRAY['Guatemala','El Progreso','Sacatepéquez','Chimaltenango','Escuintla','Santa Rosa','Sololá','Totonicapán','Quetzaltenango','Suchitepéquez','Retalhuleu','San Marcos','Huehuetenango','Quiché','Baja Verapaz','Alta Verapaz','Petén','Izabal','Zacapa','Chiquimula','Jalapa','Jutiapa'])[(d.codigo / 100)::integer])
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.municipio m WHERE m.departamento_id=dep.departamento_id AND lower(m.nombre)=lower(d.nombre));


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
UPDATE new_horizons.etnia SET es_otro=true WHERE nombre='Otra';
INSERT INTO new_horizons.nivel_estudio(nombre)
SELECT nombre FROM (VALUES ('Sin escolaridad'),('Primaria incompleta'),('Primaria completa'),('Secundaria incompleta'),('Secundaria completa'),('Diversificado incompleto'),('Diversificado completo'),('Universidad incompleta'),('Universidad completa'),('Otros')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.nivel_estudio x WHERE x.nombre=v.nombre);
UPDATE new_horizons.nivel_estudio SET es_otro=true WHERE nombre='Otros';
INSERT INTO new_horizons.ocupacion(nombre)
SELECT nombre FROM (VALUES
  ('Trabajo de casa no remunerado'),('Comerciante'),('Trabajo de casa particular'),('Supervisora'),('Mesera'),('Vendedora'),('Cocinera'),('Niñera'),('Tortillera'),('Bordadora'),('Tejedora'),('Inspectora de microbús'),('Comadrona'),('Conserje'),('Agricultora'),('Dependiente de Mostrador'),('Costurería / modista'),('Misionera'),('Estilista'),('MTS'),('Agente PNC'),('Estudiante'),('Maestra'),('Perita Contadora'),('Médica'),('Administradora de Empresas'),('Secretaria Oficinista'),('Enfermera'),('Licenciada'),('Licenciada en trabajo social'),('Ingeniera agrónoma'),('Asesora de ventas'),('Psicóloga'),('Procuradora jurídica'),('Otra')
) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.ocupacion x WHERE x.nombre=v.nombre);
UPDATE new_horizons.ocupacion SET es_otro=true WHERE nombre='Otra';

INSERT INTO new_horizons.tipo_violencia(tipo)
SELECT tipo FROM (VALUES ('Física'),('Psicológica'),('Verbal'),('Económica'),('Sexual'),('Patrimonial'),('Violación sexual'),('Laboral'),('Amenaza de muerte'),('Otra')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.tipo_violencia x WHERE x.tipo=v.tipo);
UPDATE new_horizons.tipo_violencia SET es_otro=true WHERE tipo='Otra';

INSERT INTO new_horizons.situacion_riesgo(nombre)
SELECT nombre FROM (VALUES ('Vive con quien agrede'),('La golpea frecuentemente'),('Hospitalización por agresión'),('Consumo de alcohol o drogas'),('Se encuentra embarazada'),('Se ha separado de la pareja'),('Participa en agrupaciones ilícitas'),('Otra situación')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.situacion_riesgo x WHERE x.nombre=v.nombre);
UPDATE new_horizons.situacion_riesgo SET es_otro=true WHERE nombre='Otra situación';

INSERT INTO new_horizons.objeto_agresor(nombre)
SELECT nombre FROM (VALUES ('Manos'),('Pies'),('Arma blanca'),('Brazos'),('Arma de fuego'),('Objeto'),('Todas'),('Otra')) v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.objeto_agresor x WHERE x.nombre=v.nombre);
UPDATE new_horizons.objeto_agresor SET es_otro=true WHERE nombre='Otra';

INSERT INTO new_horizons.referencia_interna(tipo)
SELECT tipo FROM (VALUES ('Área Social'),('Área Psicológica'),('Área Médica'),('Área Legal'),('Albergue'),('Guardería')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.referencia_interna x WHERE x.tipo=v.tipo);

INSERT INTO new_horizons.referencia_externa(tipo)
SELECT tipo FROM (VALUES ('Juzgado de familia'),('Juzgado de paz'),('Juzgado de femicidio'),('Ministerio de Trabajo'),('Ministerio Público'),('DEMI'),('Bufete popular'),('Centro de Salud'),('PNC'),('Hospital Nacional'),('Bufete de psicología'),('PGN'),('ASCAN'),('Patronato del Diabético'),('RENAP'),('PDH'),('Juzgado de niñez y adolescencia'),('GGM'),('Consulado de México'),('INACIF'),('Centro educativo'),('CAIMUS'),('DMM')) v(tipo)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.referencia_externa x WHERE x.tipo=v.tipo);


DO $$
DECLARE item record; existente text;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('ATENCION_INICIAL','Atención Inicial',1),
    ('AREA_LEGAL','Área Legal',2),
    ('AREA_PSICOLOGICA','Área Psicológica',3),
    ('AREA_TRABAJO_SOCIAL','Área de Trabajo Social',4),
    ('AREA_MEDICA','Área Médica',5),
    ('AREA_ALBERGUE_TEMPORAL','Área de Albergue Temporal',6),
    ('MUJERES_SEGUIMIENTO','Mujeres de Seguimiento',7),
    ('ACCIONES_MUJERES_SEGUIMIENTO','Acciones de Mujeres de Seguimiento',8),
    ('APOYO_MUJERES_TURNO','Apoyo a Mujeres en Horario de Turno',9),
    ('APOYO_TELEFONICO','Apoyo Telefónico',10),
    ('APOYO_TELEFONICO_TURNO','Apoyo Telefónico en Horario de Turno',11),
    ('REUNION_DISCUSION_PROCESOS','Reunión de Discusión de los Procesos',12),
    ('REUNION_GRUPO_FAMILIAR','Reuniones con el Grupo Familiar de las Mujeres',13),
    ('ACOMPANIAMIENTO','Acompañamientos',14),
    ('REUNION_COORDINADORAS_CAIMU','Reunión de Coordinadoras CAIMU',15),
    ('REUNION_EQUIPO_TRABAJO','Reunión con el Equipo de Trabajo',16),
    ('ACCIONES_ADMINISTRATIVAS','Acciones Administrativas',17),
    ('ESTRATEGIA_INTERVENCION','Estrategia de Intervención',18)
  ) AS aprobados(codigo,nombre,orden)
  LOOP
    SELECT nombre INTO existente FROM new_horizons.tipo_accion_evolutiva WHERE codigo=item.codigo;
    IF FOUND AND existente <> item.nombre THEN
      RAISE EXCEPTION 'El código de acción % tiene un nombre distinto',item.codigo;
    END IF;
    IF NOT FOUND THEN
      INSERT INTO new_horizons.tipo_accion_evolutiva(codigo,nombre,orden)
        VALUES(item.codigo,item.nombre,item.orden);
    END IF;
  END LOOP;
END $$;


INSERT INTO new_horizons.tipo_categoria_residencial(codigo,nombre) VALUES
  ('COLONIA','Colonia'),('BARRIO_POPULAR','Barrio Popular'),
  ('ASENTAMIENTO','Asentamiento'),('ZONA','Zona'),('ALDEA','Aldea'),
  ('CASERIO','Caserío'),('CANTON','Cantón'),('OTRO','Otro');


COMMIT;
