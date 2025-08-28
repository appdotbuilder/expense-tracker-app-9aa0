import { db } from '../db';
import { chitsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { eq } from 'drizzle-orm';

export const deleteChit = async (input: DeleteRecordInput): Promise<void> => {
  try {
    // Delete the chit record by id
    const result = await db.delete(chitsTable)
      .where(eq(chitsTable.id, input.id))
      .execute();

    // Check if any record was actually deleted
    if (result.rowCount === 0) {
      throw new Error(`Chit with id ${input.id} not found`);
    }
  } catch (error) {
    console.error('Chit deletion failed:', error);
    throw error;
  }
};