import { SetMetadata } from "@nestjs/common";

export const PUBLICO_KEY = "endpoint_publico";
export const Publico = () => SetMetadata(PUBLICO_KEY, true);
