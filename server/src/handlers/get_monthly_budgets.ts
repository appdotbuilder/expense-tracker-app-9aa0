import { db } from '../db';
import { monthlyBudgetsTable, expensesTable } from '../db/schema';
import { type MonthlyBudget, type GetMonthlyDataInput } from '../schema';
import { eq, and, gte, lt, sum, SQL } from 'drizzle-orm';

export async function getMonthlyBudgets(input: GetMonthlyDataInput): Promise<MonthlyBudget[]> {
  try {
    // Query monthly budgets for the specific user, year, and month
    const budgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(and(
        eq(monthlyBudgetsTable.user_id, input.user_id),
        eq(monthlyBudgetsTable.year, input.year),
        eq(monthlyBudgetsTable.month, input.month)
      ))
      .execute();

    // For each budget, calculate spent amount and update remaining amount
    const updatedBudgets = await Promise.all(
      budgets.map(async (budget) => {
        // Calculate spent amount for this category in the specified month
        const startDate = new Date(input.year, input.month - 1, 1); // Month is 0-indexed in Date
        const endDate = new Date(input.year, input.month, 1); // Start of next month

        const spentResult = await db.select({
          totalSpent: sum(expensesTable.amount)
        })
        .from(expensesTable)
        .where(and(
          eq(expensesTable.user_id, input.user_id),
          eq(expensesTable.category_id, budget.category_id),
          gte(expensesTable.date, startDate),
          lt(expensesTable.date, endDate)
        ))
        .execute();

        const spentAmount = parseFloat(spentResult[0]?.totalSpent || '0');
        const budgetAmount = parseFloat(budget.budget_amount);
        const newRemainingAmount = budgetAmount - spentAmount;

        // Update the remaining amount in the database
        await db.update(monthlyBudgetsTable)
          .set({
            remaining_amount: newRemainingAmount.toString(),
            updated_at: new Date()
          })
          .where(eq(monthlyBudgetsTable.id, budget.id))
          .execute();

        // Return the budget with proper numeric conversions
        return {
          ...budget,
          budget_amount: budgetAmount,
          remaining_amount: newRemainingAmount
        };
      })
    );

    return updatedBudgets;
  } catch (error) {
    console.error('Get monthly budgets failed:', error);
    throw error;
  }
}