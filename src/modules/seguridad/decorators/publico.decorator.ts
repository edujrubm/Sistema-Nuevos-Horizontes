import { SetMetadata } from "@nestjs/common";

export const PUBLICO_KEY = "endpoint_publico";
/** Excepción explícita a la autenticación global; no concede permisos institucionales. */
export const Publico = () => SetMetadata(PUBLICO_KEY, true);
