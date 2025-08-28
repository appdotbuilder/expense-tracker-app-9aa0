import { db } from '../db';
import { expensesTable } from '../db/schema';
import { type Expense, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getExpenses(input: GetUserDataInput): Promise<Expense[]> {
  try {
    // Query expenses table filtered by user_id
    const results = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.user_id, input.user_id))
      .execute();

    // Convert numeric fields from strings to numbers
    return results.map(expense => ({
      ...expense,
      amount: parseFloat(expense.amount)
    }));
  } catch (error) {
    console.error('Failed to get expenses:', error);
    throw error;
  }
}