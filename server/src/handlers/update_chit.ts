import { db } from '../db';
import { chitsTable } from '../db/schema';
import { type UpdateChitInput, type Chit } from '../schema';
import { eq } from 'drizzle-orm';

export const updateChit = async (input: UpdateChitInput): Promise<Chit> => {
  try {
    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.chit_group_id !== undefined) {
      updateData['chit_group_id'] = input.chit_group_id;
    }
    if (input.chit_name !== undefined) {
      updateData['chit_name'] = input.chit_name;
    }
    if (input.amount !== undefined) {
      updateData['amount'] = input.amount.toString(); // Convert number to string for numeric column
    }
    if (input.start_date !== undefined) {
      updateData['start_date'] = input.start_date;
    }
    if (input.notes !== undefined) {
      updateData['notes'] = input.notes;
    }

    // Update chit record
    const result = await db.update(chitsTable)
      .set(updateData)
      .where(eq(chitsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Chit not found');
    }

    // Convert numeric fields back to numbers before returning
    const chit = result[0];
    return {
      ...chit,
      amount: parseFloat(chit.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Chit update failed:', error);
    throw error;
  }
};