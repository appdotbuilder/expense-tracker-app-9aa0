import { db } from '../db';
import { creditsTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type DeleteRecordInput } from '../schema';

export async function deleteCredit(input: DeleteRecordInput): Promise<void> {
  try {
    // Delete the credit entry by id
    const result = await db.delete(creditsTable)
      .where(eq(creditsTable.id, input.id))
      .execute();

    // Check if any record was actually deleted
    if (result.rowCount === 0) {
      throw new Error(`Credit with id ${input.id} not found`);
    }
  } catch (error) {
    console.error('Credit deletion failed:', error);
    throw error;
  }
}