import { db } from '../db';
import { expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function deleteExpense(input: DeleteRecordInput): Promise<void> {
  try {
    // First, find the expense to get its details before deletion
    const expense = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, input.id))
      .execute();

    if (expense.length === 0) {
      throw new Error('Expense not found');
    }

    const expenseRecord = expense[0];
    const expenseAmount = parseFloat(expenseRecord.amount);
    const expenseDate = expenseRecord.date;
    const year = expenseDate.getFullYear();
    const month = expenseDate.getMonth() + 1; // JavaScript months are 0-indexed

    // Update the corresponding monthly budget remaining amount
    // Find the budget for the same user, category, year, and month
    const budget = await db.select()
      .from(monthlyBudgetsTable)
      .where(
        and(
          eq(monthlyBudgetsTable.user_id, expenseRecord.user_id),
          eq(monthlyBudgetsTable.category_id, expenseRecord.category_id),
          eq(monthlyBudgetsTable.year, year),
          eq(monthlyBudgetsTable.month, month)
        )
      )
      .execute();

    // If a budget exists, add back the expense amount to remaining_amount
    if (budget.length > 0) {
      const currentRemaining = parseFloat(budget[0].remaining_amount);
      const newRemaining = currentRemaining + expenseAmount;

      await db.update(monthlyBudgetsTable)
        .set({
          remaining_amount: newRemaining.toString(),
          updated_at: new Date()
        })
        .where(eq(monthlyBudgetsTable.id, budget[0].id))
        .execute();
    }

    // Delete the expense entry
    await db.delete(expensesTable)
      .where(eq(expensesTable.id, input.id))
      .execute();

  } catch (error) {
    console.error('Expense deletion failed:', error);
    throw error;
  }
}