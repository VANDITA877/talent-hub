import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ApiError, getEmployee, listDepartments, updateEmployee, type Employee, type EmployeeInput } from "../api";
import { EmployeeForm } from "../components/EmployeeForm";
import { fullName } from "../format";
import { useDocumentTitle } from "../hooks";

const EDITABLE: (keyof EmployeeInput)[] = ["firstName", "lastName", "email", "department", "jobTitle", "status", "hireDate"];

// Send only what changed. If someone else edited a different field meanwhile,
// sending the whole form would silently overwrite their change.
function changedFields(original: Employee, values: EmployeeInput): Partial<EmployeeInput> {
  const changes: Partial<EmployeeInput> = {};
  for (const key of EDITABLE) {
    if (values[key] !== original[key]) Object.assign(changes, { [key]: values[key] });
  }
  return changes;
}

export function EmployeeEditPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const backTo = `/employees${(useLocation().state as { from?: string } | null)?.from ?? ""}`;

  const employee = useQuery({ queryKey: ["employee", id], queryFn: ({ signal }) => getEmployee(id, signal) });
  const departments = useQuery({ queryKey: ["departments"], queryFn: ({ signal }) => listDepartments(signal) });
  useDocumentTitle(employee.data ? `Edit ${fullName(employee.data)}` : "Edit employee");

  const update = useMutation({
    mutationFn: (changes: Partial<EmployeeInput>) => updateEmployee(id, changes),
    onSuccess: async (saved) => {
      queryClient.setQueryData(["employee", id], saved);
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      navigate(backTo, { state: { message: `Saved changes to ${fullName(saved)}.` } });
    },
  });

  if (employee.isPending) {
    return <p role="status">Loading employee…</p>;
  }

  if (employee.isError) {
    const notFound = employee.error instanceof ApiError && employee.error.status === 404;
    return (
      <section className="empty-state">
        <h1>{notFound ? "Employee not found" : "Couldn't load employee"}</h1>
        <p>{notFound ? "This employee may have been deleted." : employee.error.message}</p>
        <div className="form-actions center">
          {!notFound && (
            <button type="button" className="button" onClick={() => employee.refetch()}>
              Try again
            </button>
          )}
          <Link to={backTo} className={notFound ? "button" : "button secondary"}>
            Back to employees
          </Link>
        </div>
      </section>
    );
  }

  const original = employee.data;
  return (
    <>
      <h1>Edit {fullName(original)}</h1>
      <EmployeeForm
        // A fresh form per employee, so navigating between two edit pages never mixes their values.
        key={original.id}
        initialValues={original}
        departments={departments.data ?? []}
        submitLabel="Save changes"
        pending={update.isPending}
        error={update.error}
        cancelTo={backTo}
        onSubmit={(values) => {
          const changes = changedFields(original, values);
          if (Object.keys(changes).length === 0) {
            navigate(backTo, { state: { message: "No changes to save." } });
            return;
          }
          update.mutate(changes);
        }}
      />
    </>
  );
}
