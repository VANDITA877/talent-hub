import { Link } from "react-router";
import { useDocumentTitle } from "../hooks";

export function ForbiddenPage() {
  useDocumentTitle("No access");
  return (
    <section className="empty-state">
      <h1>You don't have access to this page</h1>
      <p>Your account can view employees but not change them. Ask an admin if you need access.</p>
      <Link to="/employees" className="button">
        Go to employees
      </Link>
    </section>
  );
}
