import * as incomeService from "../api/services/income.service";
import { getMonthAndYearString } from "../utils";

export const incomesByMonthQuery = (date: Date) => ({
    queryKey: ['incomes', getMonthAndYearString(date)],
    queryFn: async () => incomeService.getIncomesByMonth(date),
});

// Depends on incomes and expenses of earlier months: refresh it ('carryover' key) after adding or editing either.
export const carryoverByMonthQuery = (date: Date) => ({
    queryKey: ['carryover', getMonthAndYearString(date)],
    queryFn: async () => incomeService.getCarryoverByMonth(date),
});