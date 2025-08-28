import { db } from '../db';
import { creditsTable } from '../db/schema';
import { type Credit, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getCredits(input: GetUserDataInput): Promise<Credit[]> {
  try {
    // Query credits table filtered by user_id
    const results = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.user_id, input.user_id))
      .execute();

    // Convert numeric fields from string to number for all results
    return results.map(credit => ({
      ...credit,
      amount: parseFloat(credit.amount) // Convert numeric field to number
    }));
  } catch (error) {
    console.error('Failed to get credits:', error);
    throw error;
  }
}