import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import {
  ApiError,
  SORT_FIELDS,
  STATUSES,
  deleteEmployee,
  listDepartments,
  listEmployees,
  type Employee,
  type ListParams,
  type SortField,
  type Status,
} from "../api";
import { useCurrentUser } from "../auth";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { formatDate, fullName } from "../format";
import { useDebouncedValue, useDocumentTitle } from "../hooks";

const PAGE_SIZE = 20;

// The URL is the single source of truth for what the list shows, so refresh, the back button
// and shared links all work. Anything invalid in the URL falls back to a safe default
// instead of sending a request the API would reject.
function readUrl(sp: URLSearchParams) {
  const sort = sp.get("sort");
  const status = sp.get("status");
  const page = Number.parseInt(sp.get("page") ?? "1", 10);
  return {
    q: sp.get("q") ?? "",
    department: sp.get("department") ?? "",
    status: STATUSES.includes(status as Status) ? (status as Status) : undefined,
    sort: SORT_FIELDS.includes(sort as SortField) ? (sort as SortField) : ("lastName" as SortField),
    order: sp.get("order") === "desc" ? ("desc" as const) : ("asc" as const),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

const SORTABLE_COLUMNS: { field: SortField; label: string }[] = [
  { field: "lastName", label: "Name" },
  { field: "email", label: "Email" },
  { field: "department", label: "Department" },
];

const SORT_LABELS: Record<SortField, string> = {
  firstName: "first name",
  lastName: "last name",
  email: "email",
  department: "department",
  hireDate: "hire date",
  createdAt: "date added",
};

export function EmployeeListPage() {
  useDocumentTitle("Employees");
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  // Viewers see the list without Add/Edit/Delete. The API enforces this too (403).
  const isAdmin = useCurrentUser().data?.role === "admin";
  const url = readUrl(searchParams);

  function updateUrl(
    changes: Record<string, string | number | undefined>,
    { resetPage = true, replace = false } = {},
  ) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === "") next.delete(key);
          else next.set(key, String(value));
        }
        // A new search or filter starts from page 1; page 3 of the old results means nothing.
        if (resetPage) next.delete("page");
        return next;
      },
      { replace },
    );
  }

  // --- Search box: local text, pushed to the URL after the user pauses typing ---
  const [searchText, setSearchText] = useState(url.q);
  const debouncedSearch = useDebouncedValue(searchText, 300);
  const lastPushed = useRef(url.q);

  useEffect(() => {
    const q = debouncedSearch.trim();
    if (q !== url.q) {
      lastPushed.current = q;
      // replace: typing should not add one history entry per pause.
      updateUrl({ q }, { replace: true });
    }
  }, [debouncedSearch]);

  // If q changes from outside (back button, "Clear filters"), show it in the box.
  // Skip changes we pushed ourselves, or fast typing would get overwritten.
  useEffect(() => {
    if (url.q !== lastPushed.current) {
      lastPushed.current = url.q;
      setSearchText(url.q);
    }
  }, [url.q]);

  // --- Data ---
  const params: ListParams = {
    q: url.q || undefined,
    department: url.department || undefined,
    status: url.status,
    sort: url.sort,
    order: url.order,
    limit: PAGE_SIZE,
    offset: (url.page - 1) * PAGE_SIZE,
  };
  const employees = useQuery({
    // Each set of params is its own cache entry. A slow response for an old search can never
    // replace the results of the current one.
    queryKey: ["employees", params],
    queryFn: ({ signal }) => listEmployees(params, signal),
    // Keep showing the previous page while the next loads, instead of flashing "Loading".
    placeholderData: keepPreviousData,
  });
  const departments = useQuery({ queryKey: ["departments"], queryFn: ({ signal }) => listDepartments(signal) });

  const data = employees.data;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  // e.g. deleting the only person on the last page: jump back to the new last page.
  useEffect(() => {
    if (data && !employees.isPlaceholderData && data.data.length === 0 && url.page > lastPage) {
      updateUrl({ page: lastPage === 1 ? undefined : lastPage }, { resetPage: false, replace: true });
    }
  }, [data, lastPage, url.page]);

  // --- Messages from create/edit pages ("Added Asha Verma.") ---
  const [message, setMessage] = useState<string | undefined>(
    (location.state as { message?: string } | null)?.message,
  );
  useEffect(() => {
    // Clear it from history so a refresh doesn't show it again.
    if ((location.state as { message?: string } | null)?.message) {
      navigate({ search: location.search }, { replace: true, state: null });
    }
  }, []);

  // --- Delete ---
  const [toDelete, setToDelete] = useState<Employee | null>(null);
  const remove = useMutation({
    mutationFn: (e: Employee) => deleteEmployee(e.id),
    onSettled: async (_data, error, e) => {
      // 404 means someone else already deleted it: the outcome the user wanted.
      const alreadyGone = error instanceof ApiError && error.status === 404;
      if (error && !alreadyGone) return;
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      queryClient.removeQueries({ queryKey: ["employee", e.id] });
      setMessage(alreadyGone ? `${fullName(e)} was already deleted.` : `Deleted ${fullName(e)}.`);
      setToDelete(null);
    },
  });

  function sortBy(field: SortField) {
    const order = url.sort === field && url.order === "asc" ? "desc" : "asc";
    updateUrl({ sort: field === "lastName" ? undefined : field, order: order === "asc" ? undefined : order });
  }

  const hasFilters = Boolean(url.q || url.department || url.status);
  const fromState = { from: location.search };

  return (
    <>
      <div className="page-header">
        <h1>Employees</h1>
        {isAdmin && (
          <Link to="/employees/new" state={fromState} className="button">
            Add employee
          </Link>
        )}
      </div>

      {/* role="status" is read out by screen readers when its text changes. */}
      <p role="status" className={message ? "notice" : "visually-hidden"}>
        {message}
      </p>

      <div className="filters" role="search">
        <div className="field">
          <label htmlFor="search">Search</label>
          <input
            id="search"
            type="search"
            placeholder="Name or email"
            value={searchText}
            maxLength={100}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="department">Department</label>
          <select id="department" value={url.department} onChange={(e) => updateUrl({ department: e.target.value })}>
            <option value="">All departments</option>
            {/* Keep a department from the URL selectable even if it no longer exists. */}
            {[...new Set([...(departments.data ?? []), ...(url.department ? [url.department] : [])])].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" value={url.status ?? ""} onChange={(e) => updateUrl({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {hasFilters && (
          <button
            type="button"
            className="button secondary"
            onClick={() => updateUrl({ q: undefined, department: undefined, status: undefined })}
          >
            Clear filters
          </button>
        )}
      </div>

      {employees.isPending ? (
        <p role="status">Loading employees…</p>
      ) : employees.isError && !data ? (
        <section className="empty-state" role="alert">
          <h2>Couldn't load employees</h2>
          <p>{employees.error.message}</p>
          <button type="button" className="button" onClick={() => employees.refetch()}>
            Try again
          </button>
        </section>
      ) : data && data.total === 0 ? (
        <section className="empty-state">
          {hasFilters ? (
            <>
              <h2>No employees match your filters</h2>
              <p>Try a different search, or clear the filters.</p>
            </>
          ) : (
            <>
              <h2>No employees yet</h2>
              <p>{isAdmin ? "Add your first employee to get started." : "Employees will appear here once an admin adds them."}</p>
            </>
          )}
        </section>
      ) : data ? (
        <>
          {employees.isError && (
            <p className="form-error" role="alert">
              Couldn't refresh the list: {employees.error.message}
            </p>
          )}
          <div className="table-wrap">
            <table aria-busy={employees.isFetching} className={employees.isPlaceholderData ? "is-stale" : undefined}>
              <caption className="visually-hidden">Employees, sorted by {SORT_LABELS[url.sort]} {url.order === "asc" ? "ascending" : "descending"}</caption>
              <thead>
                <tr>
                  {SORTABLE_COLUMNS.map(({ field, label }) => (
                    <SortHeader key={field} field={field} label={label} url={url} onSort={sortBy} />
                  ))}
                  <th scope="col">Job title</th>
                  <th scope="col">Status</th>
                  <SortHeader field="hireDate" label="Hire date" url={url} onSort={sortBy} />
                  {isAdmin && (
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.data.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">{fullName(e)}</th>
                    <td>{e.email}</td>
                    <td>{e.department}</td>
                    <td>{e.jobTitle}</td>
                    <td>
                      <span className={`badge ${e.status}`}>{e.status === "active" ? "Active" : "Inactive"}</span>
                    </td>
                    <td>
                      <time dateTime={e.hireDate}>{formatDate(e.hireDate)}</time>
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="row-actions">
                          <Link to={`/employees/${e.id}/edit`} state={fromState} aria-label={`Edit ${fullName(e)}`}>
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="link-button danger-text"
                            aria-label={`Delete ${fullName(e)}`}
                            onClick={() => {
                              remove.reset();
                              setToDelete(e);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <nav className="pagination" aria-label="Pagination">
            <p>
              Showing {data.offset + 1}–{data.offset + data.data.length} of {data.total}
            </p>
            <div>
              <button
                type="button"
                className="button secondary"
                disabled={url.page <= 1}
                onClick={() => updateUrl({ page: url.page - 1 === 1 ? undefined : url.page - 1 }, { resetPage: false })}
              >
                Previous
              </button>
              <span>
                Page {url.page} of {lastPage}
              </span>
              <button
                type="button"
                className="button secondary"
                disabled={url.page >= lastPage}
                onClick={() => updateUrl({ page: url.page + 1 }, { resetPage: false })}
              >
                Next
              </button>
            </div>
          </nav>
        </>
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete employee?"
        confirmLabel="Delete"
        busy={remove.isPending}
        error={remove.error && !(remove.error instanceof ApiError && remove.error.status === 404) ? remove.error.message : undefined}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onDismiss={() => !remove.isPending && setToDelete(null)}
      >
        <p>
          <strong>{toDelete && fullName(toDelete)}</strong> will be permanently removed. This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}

function SortHeader({
  field,
  label,
  url,
  onSort,
}: {
  field: SortField;
  label: string;
  url: ReturnType<typeof readUrl>;
  onSort: (field: SortField) => void;
}) {
  const active = url.sort === field;
  return (
    // aria-sort tells screen readers which column is sorted and in which direction.
    <th scope="col" aria-sort={active ? (url.order === "asc" ? "ascending" : "descending") : undefined}>
      <button type="button" className="sort-button" onClick={() => onSort(field)}>
        {label}
        <span aria-hidden="true" className="sort-icon">
          {active ? (url.order === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}
