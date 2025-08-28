import { db } from '../db';
import { chitGroupsTable, usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type CreateChitGroupInput, type ChitGroup } from '../schema';

export const createChitGroup = async (input: CreateChitGroupInput): Promise<ChitGroup> => {
  try {
    // Validate that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Insert chit group record
    const result = await db.insert(chitGroupsTable)
      .values({
        user_id: input.user_id,
        name: input.name
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Chit group creation failed:', error);
    throw error;
  }
};