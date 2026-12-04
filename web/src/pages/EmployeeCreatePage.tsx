import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { createEmployee, listDepartments } from "../api";
import { EMPTY_EMPLOYEE, EmployeeForm } from "../components/EmployeeForm";
import { fullName } from "../format";
import { useDocumentTitle } from "../hooks";

export function EmployeeCreatePage() {
  useDocumentTitle("Add employee");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Where the user came from (list with its filters), so Cancel and Save return there.
  const backTo = `/employees${(useLocation().state as { from?: string } | null)?.from ?? ""}`;
  const departments = useQuery({ queryKey: ["departments"], queryFn: ({ signal }) => listDepartments(signal) });

  const create = useMutation({
    mutationFn: createEmployee,
    onSuccess: async (employee) => {
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      navigate(backTo, { state: { message: `Added ${fullName(employee)}.` } });
    },
  });

  return (
    <>
      <h1>Add employee</h1>
      <EmployeeForm
        initialValues={EMPTY_EMPLOYEE}
        departments={departments.data ?? []}
        submitLabel="Add employee"
        pending={create.isPending}
        error={create.error}
        cancelTo={backTo}
        onSubmit={(values) => create.mutate(values)}
      />
    </>
  );
}
