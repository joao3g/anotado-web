import * as expenseService from "../api/services/expense.service";
import { getMonthAndYearString } from "../utils";
import { queryClient } from "../Routes";

export const expensesByMonthQuery = (date: Date) => ({
    queryKey: ['expenses', getMonthAndYearString(date)],
    queryFn: async () => expenseService.getExpensesByMonth(date),
});

export const expensesSummarizedByMonthQuery = (date: Date) => ({
    queryKey: ['expensesSummarized', getMonthAndYearString(date)],
    queryFn: async () => expenseService.getExpensesSummarizedByMonth(date),
});

// An expense can land in another month than the one on screen (Crédito goes to the invoice's due month),
// and it changes the Dashboard charts and what was left over into later months:
// refresh every month of the list, the charts, and the carryover.
export const invalidateAfterExpenseChange = async () => {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['expenses'] }),
        queryClient.invalidateQueries({ queryKey: ['expensesSummarized'] }),
        queryClient.invalidateQueries({ queryKey: ['carryover'] })
    ]);
}
