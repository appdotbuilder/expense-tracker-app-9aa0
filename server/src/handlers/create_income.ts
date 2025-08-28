import { db } from '../db';
import { incomeTable, usersTable, incomeSourcesTable } from '../db/schema';
import { type CreateIncomeInput, type Income } from '../schema';
import { eq } from 'drizzle-orm';

export const createIncome = async (input: CreateIncomeInput): Promise<Income> => {
  try {
    // Validate that the user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error('User not found');
    }

    // Validate that the income source exists and belongs to the user
    const sourceExists = await db.select({ id: incomeSourcesTable.id, user_id: incomeSourcesTable.user_id })
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.id, input.source_id))
      .execute();

    if (sourceExists.length === 0) {
      throw new Error('Income source not found');
    }

    if (sourceExists[0].user_id !== input.user_id) {
      throw new Error('Income source does not belong to the specified user');
    }

    // Insert income record
    const result = await db.insert(incomeTable)
      .values({
        user_id: input.user_id,
        source_id: input.source_id,
        amount: input.amount.toString(), // Convert number to string for numeric column
        date: input.date,
        notes: input.notes
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const income = result[0];
    return {
      ...income,
      amount: parseFloat(income.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Income creation failed:', error);
    throw error;
  }
};