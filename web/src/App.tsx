import { Link, Navigate, Route, Routes } from "react-router";
import { EmployeeCreatePage } from "./pages/EmployeeCreatePage";
import { EmployeeEditPage } from "./pages/EmployeeEditPage";
import { EmployeeListPage } from "./pages/EmployeeListPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
  return (
    <>
      {/* Lets keyboard and screen reader users jump past the header. */}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <Link to="/employees" className="brand">
          TalentHub
        </Link>
      </header>
      <main id="main" className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/employees" replace />} />
          <Route path="/employees" element={<EmployeeListPage />} />
          <Route path="/employees/new" element={<EmployeeCreatePage />} />
          <Route path="/employees/:id/edit" element={<EmployeeEditPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  );
}
