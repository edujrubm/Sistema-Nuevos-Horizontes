interface AdmissionMultiSelectProps {
  id: string;
  options: Array<{ value: string; label: string }>;
  values: string[];
  onChange: (values: string[]) => void;
  required?: boolean;
  invalid?: boolean;
  exclusive?: string;
}

export function AdmissionMultiSelect({
  id,
  options,
  values,
  onChange,
  required,
  invalid,
  exclusive,
}: AdmissionMultiSelectProps) {
  return (
    <div>
      <select
        id={id}
        value=""
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        onChange={({ currentTarget }) => {
          const choice = currentTarget.value;
          if (!choice || values.includes(choice)) return;
          onChange(choice === exclusive ? [choice] : [
            ...values.filter((value) => value !== exclusive),
            choice,
          ]);
        }}
      >
        <option value="">Seleccionar</option>
        {options.map(({ value, label }) => (
          <option key={value} value={value} disabled={values.includes(value)}>
            {label}
          </option>
        ))}
      </select>
      {values.length > 0 && (
        <ul aria-label="Opciones seleccionadas">
          {values.map((value) => {
            const label = options.find((option) => option.value === value)?.label ?? value;
            return (
              <li key={value}>
                {label}{" "}
                <button
                  className="button text"
                  type="button"
                  aria-label={`Quitar ${label}`}
                  onClick={() => onChange(values.filter((item) => item !== value))}
                >
                  Quitar
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
