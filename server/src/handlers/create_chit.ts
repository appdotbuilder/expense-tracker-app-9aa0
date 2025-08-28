import { db } from '../db';
import { chitsTable, usersTable, chitGroupsTable } from '../db/schema';
import { type CreateChitInput, type Chit } from '../schema';
import { eq } from 'drizzle-orm';

export const createChit = async (input: CreateChitInput): Promise<Chit> => {
  try {
    // Validate that user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Validate that chit group exists and belongs to the user
    const chitGroupExists = await db.select({ id: chitGroupsTable.id, user_id: chitGroupsTable.user_id })
      .from(chitGroupsTable)
      .where(eq(chitGroupsTable.id, input.chit_group_id))
      .execute();

    if (chitGroupExists.length === 0) {
      throw new Error(`Chit group with id ${input.chit_group_id} does not exist`);
    }

    if (chitGroupExists[0].user_id !== input.user_id) {
      throw new Error(`Chit group with id ${input.chit_group_id} does not belong to user ${input.user_id}`);
    }

    // Insert chit record
    const result = await db.insert(chitsTable)
      .values({
        user_id: input.user_id,
        chit_group_id: input.chit_group_id,
        chit_name: input.chit_name,
        amount: input.amount.toString(), // Convert number to string for numeric column
        start_date: input.start_date,
        notes: input.notes
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const chit = result[0];
    return {
      ...chit,
      amount: parseFloat(chit.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Chit creation failed:', error);
    throw error;
  }
};