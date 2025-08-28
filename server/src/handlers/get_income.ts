import { db } from '../db';
import { incomeTable } from '../db/schema';
import { type Income, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getIncome(input: GetUserDataInput): Promise<Income[]> {
  try {
    // Query income table filtered by user_id
    const results = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.user_id, input.user_id))
      .execute();

    // Convert numeric fields to numbers before returning
    return results.map(income => ({
      ...income,
      amount: parseFloat(income.amount) // Convert numeric string to number
    }));
  } catch (error) {
    console.error('Failed to fetch income:', error);
    throw error;
  }
}