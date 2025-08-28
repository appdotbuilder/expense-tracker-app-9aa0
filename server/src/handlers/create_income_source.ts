import { db } from '../db';
import { incomeSourcesTable, usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type CreateIncomeSourceInput, type IncomeSource } from '../schema';

export const createIncomeSource = async (input: CreateIncomeSourceInput): Promise<IncomeSource> => {
  try {
    // Validate the user exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (existingUser.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert income source record
    const result = await db.insert(incomeSourcesTable)
      .values({
        user_id: input.user_id,
        name: input.name
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Income source creation failed:', error);
    throw error;
  }
};