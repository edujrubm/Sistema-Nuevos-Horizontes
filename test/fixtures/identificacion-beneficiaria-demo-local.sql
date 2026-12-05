-- Exclusivo de la demostración LOCAL con las fixtures sintéticas. No aplicar en la BD del grupo.
BEGIN;
SET LOCAL new_horizons.actor_id='1';
SET LOCAL new_horizons.motivo='Preparación de demostración sintética de Persona 4';
INSERT INTO new_horizons.documento_identificacion_beneficiaria(
  beneficiaria_id,
  tipo_documento,
  numero,
  pais_emisor_id
)
SELECT 100, 'DPI_CUI', '9999999999901', pais_id
FROM new_horizons.pais
WHERE nombre = 'Guatemala'
ON CONFLICT (beneficiaria_id, tipo_documento, numero) DO NOTHING;
COMMIT;
