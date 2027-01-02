import { registerDecorator, ValidationOptions } from "class-validator";

export function esIdPostgres(value: unknown): value is string {
  return typeof value === "string" &&
    /^[1-9]\d{0,18}$/.test(value) &&
    BigInt(value) <= 9223372036854775807n;
}

export function IsPgId(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: "isPgId",
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate: esIdPostgres,
        defaultMessage: () =>
          `${propertyName} debe ser un bigint positivo representado como texto`,
      },
    });
}
