import { SetMetadata } from "@nestjs/common";

export const SOLO_SESION_KEY = "solo_sesion_propia";
/** Operación sobre la cuenta propia: exige autenticación, sin capacidad institucional. */
export const SoloSesion = () => SetMetadata(SOLO_SESION_KEY, true);
