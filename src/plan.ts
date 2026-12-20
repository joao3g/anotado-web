// Date and limit helpers for the family plan. Dates are "YYYY-MM-DD" strings read in UTC, so no day ever shifts.

// Today in Brazil as "YYYY-MM-DD" (the backend counts plan days and months in Brazil time).
export const brazilToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

// "2027-01-05" -> "5 de janeiro de 2027".
export const formatLongDate = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// Whole days from today (Brazil) to `iso`: 0 = today, negative = past. Both are UTC midnights, so the difference is exact.
export const daysUntil = (iso: string) => {
    const today = brazilToday();
    const toUtc = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
    return Math.round((toUtc(iso) - toUtc(today)) / 86_400_000);
};

// Name of the month after this one (Brazil), when the monthly allowance renews: "janeiro".
export const nextMonthName = () => {
    const today = brazilToday();
    return new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1))
        .toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });
};

// Where a count stands against its limit. null limit = unlimited.
export type LimitState = "unlimited" | "below" | "at" | "above";

export const limitState = (used: number, limit: number | null): LimitState =>
    limit === null ? "unlimited" : used < limit ? "below" : used === limit ? "at" : "above";
