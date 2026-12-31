import type { Ref } from "react";

interface Option {
  value: string;
  label: string;
}

interface AdmissionSelectProps {
  id: string;
  name?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  selectRef?: Ref<HTMLSelectElement>;
  placeholder?: string | null;
  required?: boolean;
  invalid?: boolean;
  otherInSelect?: boolean;
  disabled?: boolean;
}

const otherLabels = new Set([
  "otro",
  "otra",
  "otros",
  "otras",
  "otra discapacidad",
  "otra situación",
  "otra relación",
]);

export function AdmissionSelect({
  id,
  name,
  options,
  value,
  onChange,
  onBlur,
  selectRef,
  placeholder = "Seleccionar",
  required,
  invalid,
  otherInSelect,
  disabled,
}: AdmissionSelectProps) {
  // Mantiene el valor original del catálogo, incluso cuando la opción usa un ID.
  const other = otherInSelect ? undefined : options.find(({ label }) =>
    otherLabels.has(label.trim().toLocaleLowerCase("es-GT")),
  );
  const otherSelected = other !== undefined && value === other.value;
  const select = (
    <select
      id={id}
      name={name}
      ref={selectRef}
      value={otherSelected ? "" : value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onBlur={onBlur}
      disabled={disabled || otherSelected}
      required={required && !otherSelected}
      aria-invalid={invalid || undefined}
    >
      {(placeholder || otherSelected) && (
        <option value="">{placeholder ?? "Seleccionar"}</option>
      )}
      {options
        .filter((option) => option !== other)
        .map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
    </select>
  );

  if (!other) return select;
  return (
    <div className="select-with-other">
      {select}
      <label className="checkbox-choice">
        <input
          type="checkbox"
          checked={otherSelected}
          aria-describedby={`${id}-label`}
          onBlur={onBlur}
          onChange={(event) =>
            onChange(event.currentTarget.checked ? other.value : "")
          }
        />
        {other.label}
      </label>
    </div>
  );
}
