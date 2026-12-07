import { api } from "./client";
import type { ExpenseCreate, Expense, ExpenseSummarized, ExpenseTotal, ExpenseUpdate } from "../types/expense";

// Returns the due date ("YYYY-MM-DD") the backend chose: for CREDIT, the invoice the purchase went to.
// undefined with an older API that answers without a body.
export const createExpense = async (expenseData: ExpenseCreate) => {
    const { data } = await api.post<{ dueDate?: string } | string>(`/expense/create`, expenseData);
    return typeof data === "object" && data?.dueDate ? data.dueDate : undefined;
}

// Returns the saved expense's due date ("YYYY-MM-DD"), recomputed by the backend when the date or card changed.
export const updateExpense = async (expenseData: ExpenseUpdate) => {
    const { data } = await api.patch<{ dueDate?: string }>(`/expense/update`, expenseData);
    return typeof data === "object" && data?.dueDate ? data.dueDate.slice(0, 10) : undefined;
}

export const getExpensesByMonth = async (date: Date) => {
    const { data } = await api.get<Expense[]>(`/expense/getByMonth/${date.toLocaleDateString("en-CA")}`);

    return data;
};

export const getExpensesSummarizedByMonth = async (date: Date) => {
    const { data } = await api.get<ExpenseSummarized>(`/expense/getSummarizedByMonth/${date.toLocaleDateString("en-CA")}`);

    return data;
};

export const getExpensesTotalByMonth = async (date: Date) => {
    const startDate = new Date(date);
    startDate.setUTCHours(0, 0, 0);
    startDate.setUTCDate(1);

    const endDate = new Date(date);
    endDate.setUTCHours(23, 59, 59);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setUTCDate(0);

    const { data } = await api.post<ExpenseTotal>(`/expense/totalByRange`, {
        startDate: startDate.toLocaleDateString("en-CA"),
        endDate: endDate.toLocaleDateString("en-CA")
    });

    return data;
};

export const deleteExpense = async (incomeId: string) => {
    await api.delete<void>(`/expense/remove/${incomeId}`);
};