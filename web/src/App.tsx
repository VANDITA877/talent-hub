import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router";
import { logout } from "./api";
import { ME_KEY, RequireAdmin, RequireAuth, useCurrentUser } from "./auth";
import { EmployeeCreatePage } from "./pages/EmployeeCreatePage";
import { EmployeeEditPage } from "./pages/EmployeeEditPage";
import { EmployeeListPage } from "./pages/EmployeeListPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
  return (
    <>
      {/* Lets keyboard and screen reader users jump past the header. */}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/employees" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/employees" element={<RequireAuth><EmployeeListPage /></RequireAuth>} />
          <Route
            path="/employees/new"
            element={<RequireAuth><RequireAdmin><EmployeeCreatePage /></RequireAdmin></RequireAuth>}
          />
          <Route
            path="/employees/:id/edit"
            element={<RequireAuth><RequireAdmin><EmployeeEditPage /></RequireAdmin></RequireAuth>}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  );
}

function Header() {
  const me = useCurrentUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = useMutation({
    mutationFn: logout,
    // Log out locally even if the request failed (e.g. offline): the user asked to leave.
    onSettled: () => {
      queryClient.clear(); // no employee data left in memory for the next person at this computer
      queryClient.setQueryData(ME_KEY, null);
      navigate("/login", { replace: true });
    },
  });

  return (
    <header className="site-header">
      <Link to="/employees" className="brand">
        TalentHub
      </Link>
      {me.data && (
        <div className="user-menu">
          <span>
            {me.data.name} <span className="role">{me.data.role}</span>
          </span>
          <button type="button" className="header-button" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
            Log out
          </button>
        </div>
      )}
    </header>
  );
}
