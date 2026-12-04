const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// "2024-02-29" -> "29 Feb 2024". Parsed and formatted in UTC, so the day never shifts with the
// viewer's timezone (new Date("2024-02-29") then formatting locally can show the 28th).
export const formatDate = (isoDate: string) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

export const fullName = (e: { firstName: string; lastName: string }) => `${e.firstName} ${e.lastName}`;
