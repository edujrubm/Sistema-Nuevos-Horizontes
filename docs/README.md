# Documentación vigente

Este directorio contiene la documentación operativa del proyecto. La fuente de
verdad del comportamiento implementado es el código versionado; para la base
de datos también lo son las migraciones aplicadas en cada ambiente.

## Lectura recomendada

1. [Guía técnica](GUIA_TECNICA.md): arquitectura, límites técnicos y cómo verificar cambios.
2. [Decisiones y dudas](DECISIONES_Y_DUDAS.md): decisiones confirmadas y asuntos que aún requieren acuerdo.
3. [Contrato de errores API](CONTRATO_ERRORES_API.md): respuesta uniforme de errores del backend.
4. [Flujo de ramas](flujo-de-ramas.md): colaboración con Git.
5. [Integración de módulos](INTEGRACION_MODULOS.md), [planificación técnica](PLANES_TECNICOS.md) y [verificación de calidad](VERIFICACION_CALIDAD.md).
6. [Historial de cambios y publicaciones](HISTORIAL_DOCUMENTAL.md).
7. Las referencias centralizadas de frontend, módulos, Seguridad, migraciones,
   datos sintéticos y Postman dentro de `GUIA_TECNICA.md`.

## Cómo mantenerla

- No crear archivos Markdown nuevos. Para avance, entrega, cierre o publicación usar `HISTORIAL_DOCUMENTAL.md`; para integración, planificación o QA actualizar respectivamente `INTEGRACION_MODULOS.md`, `PLANES_TECNICOS.md` o `VERIFICACION_CALIDAD.md`.
- Cada entrega que se confirme y publique se registra en `HISTORIAL_DOCUMENTAL.md` con su alcance, validación, rama y destino de push. Git, pull requests e incidencias conservan el detalle técnico adicional.
- Antes de implementar una decisión de negocio, regístrala o resuélvela en `DECISIONES_Y_DUDAS.md` con el formato indicado allí.
- Un agente de IA no decide una duda pendiente: debe formular la pregunta al equipo responsable y detener sólo el trabajo que dependa de esa respuesta. Las reglas completas están en `../AGENTS.md`.
- Cuando una decisión afecte código, migraciones o contrato, actualiza también el archivo técnico que corresponda en el mismo cambio.
- Una migración aplicada es inmutable. Su existencia en Git no demuestra que esté aplicada en Neon u otro ambiente: registrar esa comprobación en la decisión o despliegue correspondiente.
- No crear `README.md` dentro de módulos o carpetas técnicas. El único README de
  entrada es el de la raíz y este archivo funciona como índice de `docs/`.

| Si el cambio trata de… | Actualizar este único documento |
| --- | --- |
| Avance, entrega, cierre o push | `HISTORIAL_DOCUMENTAL.md` |
| Integración entre módulos | `INTEGRACION_MODULOS.md` |
| Reconstrucción, inventario o estado técnico | `PLANES_TECNICOS.md` |
| QA, pruebas o validación | `VERIFICACION_CALIDAD.md` |
| Arquitectura, herramientas o persistencia | `GUIA_TECNICA.md` |
| Regla de negocio no resuelta | `DECISIONES_Y_DUDAS.md` |

Los documentos retirados durante la limpieza del 12 de noviembre de 2026 eran propuestas, reportes de integración o contexto duplicado. Permanecen recuperables mediante el historial de Git.
