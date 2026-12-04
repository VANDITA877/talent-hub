import { useEffect, useState } from "react";

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · TalentHub`;
  }, [title]);
}

// Returns `value` only after it has stopped changing for `delay` ms.
// Used for search: one request when the user pauses, not one per keystroke.
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
