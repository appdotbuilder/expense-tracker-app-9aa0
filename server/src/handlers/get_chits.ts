import { db } from '../db';
import { chitsTable, chitGroupsTable } from '../db/schema';
import { type Chit, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getChits(input: GetUserDataInput): Promise<Chit[]> {
  try {
    // Query chits with chit group data joined
    const results = await db.select({
      id: chitsTable.id,
      user_id: chitsTable.user_id,
      chit_group_id: chitsTable.chit_group_id,
      chit_name: chitsTable.chit_name,
      amount: chitsTable.amount,
      start_date: chitsTable.start_date,
      notes: chitsTable.notes,
      created_at: chitsTable.created_at,
      updated_at: chitsTable.updated_at,
    })
    .from(chitsTable)
    .innerJoin(chitGroupsTable, eq(chitsTable.chit_group_id, chitGroupsTable.id))
    .where(eq(chitsTable.user_id, input.user_id))
    .execute();

    // Convert numeric fields to numbers
    return results.map(chit => ({
      ...chit,
      amount: parseFloat(chit.amount) // Convert string to number
    }));
  } catch (error) {
    console.error('Failed to fetch chits:', error);
    throw error;
  }
}