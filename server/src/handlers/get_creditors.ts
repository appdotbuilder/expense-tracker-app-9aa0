import { db } from '../db';
import { creditorsTable } from '../db/schema';
import { type Creditor, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export const getCreditors = async (input: GetUserDataInput): Promise<Creditor[]> => {
  try {
    // Query creditors table filtered by user_id
    const results = await db.select()
      .from(creditorsTable)
      .where(eq(creditorsTable.user_id, input.user_id))
      .execute();

    // Return the list of creditors (no numeric conversions needed for this table)
    return results;
  } catch (error) {
    console.error('Failed to get creditors:', error);
    throw error;
  }
};