import { db } from '../db';
import { chitGroupsTable } from '../db/schema';
import { type ChitGroup, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function getChitGroups(input: GetUserDataInput): Promise<ChitGroup[]> {
  try {
    const results = await db.select()
      .from(chitGroupsTable)
      .where(eq(chitGroupsTable.user_id, input.user_id))
      .execute();

    return results.map(chitGroup => ({
      ...chitGroup
    }));
  } catch (error) {
    console.error('Failed to fetch chit groups:', error);
    throw error;
  }
}