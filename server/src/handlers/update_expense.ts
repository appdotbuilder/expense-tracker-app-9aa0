import { db } from '../db';
import { expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type UpdateExpenseInput, type Expense } from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export async function updateExpense(input: UpdateExpenseInput): Promise<Expense> {
  try {
    // First, get the existing expense to check ownership and get current values
    const existingExpenses = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, input.id))
      .execute();

    if (existingExpenses.length === 0) {
      throw new Error('Expense not found');
    }

    const existingExpense = existingExpenses[0];
    const oldAmount = parseFloat(existingExpense.amount);
    const oldCategoryId = existingExpense.category_id;
    const expenseMonth = existingExpense.date.getMonth() + 1;
    const expenseYear = existingExpense.date.getFullYear();

    // Prepare update data
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.category_id !== undefined) {
      updateData.category_id = input.category_id;
    }
    if (input.amount !== undefined) {
      updateData.amount = input.amount.toString();
    }
    if (input.date !== undefined) {
      updateData.date = input.date;
    }
    if (input.notes !== undefined) {
      updateData.notes = input.notes;
    }

    // Update the expense
    const updatedResults = await db.update(expensesTable)
      .set(updateData)
      .where(eq(expensesTable.id, input.id))
      .returning()
      .execute();

    const updatedExpense = updatedResults[0];
    const newAmount = input.amount !== undefined ? input.amount : oldAmount;
    const newCategoryId = input.category_id !== undefined ? input.category_id : oldCategoryId;

    // Update monthly budget if amount or category changed
    const amountChanged = input.amount !== undefined && input.amount !== oldAmount;
    const categoryChanged = input.category_id !== undefined && input.category_id !== oldCategoryId;

    if (amountChanged || categoryChanged) {
      // If category changed, restore old budget and update new budget
      if (categoryChanged) {
        // Restore amount to old category budget
        await db.update(monthlyBudgetsTable)
          .set({
            remaining_amount: sql`remaining_amount + ${oldAmount}`,
            updated_at: new Date()
          })
          .where(and(
            eq(monthlyBudgetsTable.user_id, existingExpense.user_id),
            eq(monthlyBudgetsTable.category_id, oldCategoryId),
            eq(monthlyBudgetsTable.year, expenseYear),
            eq(monthlyBudgetsTable.month, expenseMonth)
          ))
          .execute();

        // Deduct amount from new category budget
        await db.update(monthlyBudgetsTable)
          .set({
            remaining_amount: sql`remaining_amount - ${newAmount}`,
            updated_at: new Date()
          })
          .where(and(
            eq(monthlyBudgetsTable.user_id, existingExpense.user_id),
            eq(monthlyBudgetsTable.category_id, newCategoryId),
            eq(monthlyBudgetsTable.year, expenseYear),
            eq(monthlyBudgetsTable.month, expenseMonth)
          ))
          .execute();
      } else if (amountChanged) {
        // Only amount changed - adjust the difference
        const amountDifference = newAmount - oldAmount;
        await db.update(monthlyBudgetsTable)
          .set({
            remaining_amount: sql`remaining_amount - ${amountDifference}`,
            updated_at: new Date()
          })
          .where(and(
            eq(monthlyBudgetsTable.user_id, existingExpense.user_id),
            eq(monthlyBudgetsTable.category_id, newCategoryId),
            eq(monthlyBudgetsTable.year, expenseYear),
            eq(monthlyBudgetsTable.month, expenseMonth)
          ))
          .execute();
      }
    }

    // Convert numeric fields back to numbers before returning
    return {
      ...updatedExpense,
      amount: parseFloat(updatedExpense.amount)
    };
  } catch (error) {
    console.error('Expense update failed:', error);
    throw error;
  }
}