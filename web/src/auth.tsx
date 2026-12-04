import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { ApiError, getCurrentUser } from "./api";
import { ForbiddenPage } from "./pages/ForbiddenPage";

export const ME_KEY = ["me"] as const;

// Who is logged in (or null). Asked once, then kept: login and logout update it directly.
export function useCurrentUser() {
  return useQuery({ queryKey: ME_KEY, queryFn: ({ signal }) => getCurrentUser(signal), staleTime: Infinity });
}

// Set when the API answers 401 to a logged-in user (session expired or ended elsewhere),
// so the login page can say why the user is there.
let sessionExpired = false;
export const takeSessionExpired = () => {
  const value = sessionExpired;
  sessionExpired = false;
  return value;
};

// Called for every failed query and mutation (see main.tsx).
export function handleAuthError(queryClient: QueryClient, error: unknown) {
  if (error instanceof ApiError && error.code === "UNAUTHENTICATED" && queryClient.getQueryData(ME_KEY)) {
    sessionExpired = true;
    queryClient.setQueryData(ME_KEY, null); // RequireAuth sees this and sends the user to /login
  }
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useCurrentUser();
  const location = useLocation();

  if (me.isPending) return <p role="status">Loading…</p>;
  if (me.isError) {
    return (
      <section className="empty-state" role="alert">
        <h1>Couldn't reach TalentHub</h1>
        <p>{me.error.message}</p>
        <button type="button" className="button" onClick={() => me.refetch()}>
          Try again
        </button>
      </section>
    );
  }
  if (!me.data) {
    // Remember where the user was going, to send them back after logging in.
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
}

// The UI hides admin-only buttons, but someone can still type the URL. The real protection
// is the API (403); this just shows a clear page instead of a form that cannot be saved.
export function RequireAdmin({ children }: { children: ReactNode }) {
  const me = useCurrentUser();
  if (me.data?.role !== "admin") return <ForbiddenPage />;
  return children;
}
