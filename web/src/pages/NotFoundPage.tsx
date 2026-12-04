import { Link } from "react-router";
import { useDocumentTitle } from "../hooks";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <section className="empty-state">
      <h1>Page not found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <Link to="/employees" className="button">
        Go to employees
      </Link>
    </section>
  );
}
