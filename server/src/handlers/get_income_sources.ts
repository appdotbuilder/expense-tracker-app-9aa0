import { db } from '../db';
import { incomeSourcesTable } from '../db/schema';
import { type IncomeSource, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export const getIncomeSources = async (input: GetUserDataInput): Promise<IncomeSource[]> => {
  try {
    const results = await db.select()
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.user_id, input.user_id))
      .execute();

    return results;
  } catch (error) {
    console.error('Get income sources failed:', error);
    throw error;
  }
};