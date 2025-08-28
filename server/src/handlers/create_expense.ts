import { db } from '../db';
import { expensesTable, usersTable, categoriesTable, monthlyBudgetsTable } from '../db/schema';
import { type CreateExpenseInput, type Expense } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createExpense = async (input: CreateExpenseInput): Promise<Expense> => {
  try {
    // Verify user exists
    const userExists = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Verify category exists and belongs to user
    const categoryExists = await db.select()
      .from(categoriesTable)
      .where(
        and(
          eq(categoriesTable.id, input.category_id),
          eq(categoriesTable.user_id, input.user_id)
        )
      )
      .execute();

    if (categoryExists.length === 0) {
      throw new Error(`Category with id ${input.category_id} does not exist or does not belong to user`);
    }

    // Insert expense record
    const result = await db.insert(expensesTable)
      .values({
        user_id: input.user_id,
        category_id: input.category_id,
        amount: input.amount.toString(), // Convert number to string for numeric column
        date: input.date,
        notes: input.notes
      })
      .returning()
      .execute();

    const createdExpense = result[0];

    // Update monthly budget remaining amount if exists
    const currentMonth = input.date.getMonth() + 1; // getMonth() returns 0-11, we need 1-12
    const currentYear = input.date.getFullYear();

    const monthlyBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(
        and(
          eq(monthlyBudgetsTable.user_id, input.user_id),
          eq(monthlyBudgetsTable.category_id, input.category_id),
          eq(monthlyBudgetsTable.year, currentYear),
          eq(monthlyBudgetsTable.month, currentMonth)
        )
      )
      .execute();

    if (monthlyBudget.length > 0) {
      const currentRemainingAmount = parseFloat(monthlyBudget[0].remaining_amount);
      const newRemainingAmount = currentRemainingAmount - input.amount;

      await db.update(monthlyBudgetsTable)
        .set({
          remaining_amount: newRemainingAmount.toString(), // Convert number to string for numeric column
          updated_at: new Date()
        })
        .where(eq(monthlyBudgetsTable.id, monthlyBudget[0].id))
        .execute();
    }

    // Convert numeric fields back to numbers before returning
    return {
      ...createdExpense,
      amount: parseFloat(createdExpense.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Expense creation failed:', error);
    throw error;
  }
};