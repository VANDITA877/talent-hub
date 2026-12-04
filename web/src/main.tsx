import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ApiError } from "./api";
import { App } from "./App";
import { handleAuthError } from "./auth";
import "./styles.css";

const queryClient: QueryClient = new QueryClient({
  // One place that notices "session expired" from any request, instead of every page checking.
  queryCache: new QueryCache({ onError: (error) => handleAuthError(queryClient, error) }),
  mutationCache: new MutationCache({ onError: (error) => handleAuthError(queryClient, error) }),
  defaultOptions: {
    queries: {
      // Retry network and server errors (they can be temporary), never 4xx: asking again
      // for an employee that does not exist will not make it exist.
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2,
      staleTime: 10_000,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
