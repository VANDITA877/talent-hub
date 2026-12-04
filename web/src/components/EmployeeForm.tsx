import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ApiError, STATUSES, type EmployeeInput } from "../api";

type Field = keyof EmployeeInput;
type FieldErrors = Partial<Record<Field, string>>;

interface Props {
  initialValues: EmployeeInput;
  departments: string[];
  submitLabel: string;
  pending: boolean;
  error: unknown;
  cancelTo: string;
  onSubmit: (values: EmployeeInput) => void;
}

export const EMPTY_EMPLOYEE: EmployeeInput = {
  firstName: "",
  lastName: "",
  email: "",
  department: "",
  jobTitle: "",
  status: "active",
  hireDate: "",
};

const FIELD_ORDER: Field[] = ["firstName", "lastName", "email", "department", "jobTitle", "status", "hireDate"];

// The API is the single source of truth for validation. The form shows the API's errors
// next to the right field instead of duplicating every rule in the browser.
function splitErrors(error: unknown): { fields: FieldErrors; form?: string } {
  if (!(error instanceof ApiError)) return { fields: {} };
  if (error.code === "EMAIL_TAKEN") return { fields: { email: error.message } };
  if (error.code === "VALIDATION_ERROR" && error.details.length) {
    const fields: FieldErrors = {};
    const other: string[] = [];
    for (const d of error.details) {
      if (d.field && FIELD_ORDER.includes(d.field as Field)) fields[d.field as Field] ??= d.message;
      else other.push(d.message);
    }
    return { fields, form: other.length ? other.join(". ") : undefined };
  }
  return { fields: {}, form: error.message };
}

export function EmployeeForm({ initialValues, departments, submitLabel, pending, error, cancelTo, onSubmit }: Props) {
  const [values, setValues] = useState(initialValues);
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const { fields: fieldErrors, form: formError } = splitErrors(error);

  // After a failed submit, move focus to the first field with an error, so keyboard and
  // screen reader users land on the problem instead of hunting for it.
  useEffect(() => {
    const first = FIELD_ORDER.find((f) => fieldErrors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [error]);

  const set = (field: Field) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pending) onSubmit(values);
  }

  const fieldProps = (field: Field) => {
    const errorId = `${idPrefix}-${field}-error`;
    return {
      id: `${idPrefix}-${field}`,
      name: field,
      value: values[field],
      onChange: set(field),
      "aria-invalid": fieldErrors[field] ? true : undefined,
      "aria-describedby": fieldErrors[field] ? errorId : undefined,
    };
  };

  const label = (field: Field, text: string) => <label htmlFor={`${idPrefix}-${field}`}>{text}</label>;
  const errorText = (field: Field) =>
    fieldErrors[field] && (
      <p className="field-error" id={`${idPrefix}-${field}-error`}>
        {fieldErrors[field]}
      </p>
    );

  return (
    // noValidate: the browser's own popups would block the request before the API can answer,
    // and they look different in every browser. Errors come from the API instead.
    <form ref={formRef} className="form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      {/* Announce field errors once to screen readers, without reading every message twice. */}
      <p className="visually-hidden" role="alert">
        {Object.keys(fieldErrors).length ? "Please fix the highlighted fields." : ""}
      </p>

      <div className="form-grid">
        <div className="field">
          {label("firstName", "First name")}
          <input {...fieldProps("firstName")} autoComplete="given-name" maxLength={100} />
          {errorText("firstName")}
        </div>
        <div className="field">
          {label("lastName", "Last name")}
          <input {...fieldProps("lastName")} autoComplete="family-name" maxLength={100} />
          {errorText("lastName")}
        </div>
        <div className="field span-2">
          {label("email", "Email")}
          <input {...fieldProps("email")} type="email" autoComplete="off" maxLength={254} />
          {errorText("email")}
        </div>
        <div className="field">
          {label("department", "Department")}
          <input {...fieldProps("department")} list={`${idPrefix}-departments`} maxLength={100} />
          <datalist id={`${idPrefix}-departments`}>
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          {errorText("department")}
        </div>
        <div className="field">
          {label("jobTitle", "Job title")}
          <input {...fieldProps("jobTitle")} maxLength={100} />
          {errorText("jobTitle")}
        </div>
        <div className="field">
          {label("status", "Status")}
          <select {...fieldProps("status")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "active" ? "Active" : "Inactive"}
              </option>
            ))}
          </select>
          {errorText("status")}
        </div>
        <div className="field">
          {label("hireDate", "Hire date")}
          <input {...fieldProps("hireDate")} type="date" />
          {errorText("hireDate")}
        </div>
      </div>

      <div className="form-actions">
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link to={cancelTo} className="button secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
