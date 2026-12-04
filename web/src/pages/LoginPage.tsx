import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { ApiError, login } from "../api";
import { ME_KEY, takeSessionExpired, useCurrentUser } from "../auth";
import { useDocumentTitle } from "../hooks";

export function LoginPage() {
  useDocumentTitle("Log in");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useCurrentUser();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/employees";
  // Read once on first render: was the user sent here because their session ended?
  const [expired] = useState(takeSessionExpired);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const signIn = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (user) => {
      // Drop anything cached from a previous user before showing this one's data.
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, user);
      navigate(from, { replace: true });
    },
  });

  if (me.data) return <Navigate to={from} replace />;

  const error = signIn.error;
  const fieldError = (field: string) =>
    error instanceof ApiError ? error.details.find((d) => d.field === field)?.message : undefined;
  const emailError = fieldError("email");
  const passwordError = fieldError("password");
  // Wrong password, too many attempts, server down: one message above the form.
  const formError = error && !emailError && !passwordError ? error.message : undefined;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!signIn.isPending) signIn.mutate();
  }

  return (
    <section className="login">
      <h1>Log in to TalentHub</h1>
      {expired && !error && (
        <p className="notice" role="status">
          Your session has ended. Please log in again.
        </p>
      )}
      <form className="form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "login-email-error" : undefined}
            autoFocus
          />
          {emailError && (
            <p className="field-error" id="login-email-error">
              {emailError}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={passwordError ? "login-password-error" : undefined}
          />
          {passwordError && (
            <p className="field-error" id="login-password-error">
              {passwordError}
            </p>
          )}
        </div>
        <div className="form-actions">
          <button type="submit" className="button full" disabled={signIn.isPending}>
            {signIn.isPending ? "Logging in…" : "Log in"}
          </button>
        </div>
      </form>
    </section>
  );
}
