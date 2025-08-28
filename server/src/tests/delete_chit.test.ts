import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, chitGroupsTable, chitsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { deleteChit } from '../handlers/delete_chit';
import { eq } from 'drizzle-orm';

// Test input
const testInput: DeleteRecordInput = {
  id: 1
};

describe('deleteChit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a chit', async () => {
    // Create prerequisite data: user and chit group
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: userResult[0].id,
        name: 'Test Group'
      })
      .returning()
      .execute();

    // Create test chit
    const chitResult = await db.insert(chitsTable)
      .values({
        user_id: userResult[0].id,
        chit_group_id: chitGroupResult[0].id,
        chit_name: 'Test Chit',
        amount: '1000.00',
        start_date: new Date('2024-01-01'),
        notes: 'Test notes'
      })
      .returning()
      .execute();

    const chitId = chitResult[0].id;

    // Delete the chit
    await deleteChit({ id: chitId });

    // Verify chit is deleted
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, chitId))
      .execute();

    expect(chits).toHaveLength(0);
  });

  it('should throw error when chit does not exist', async () => {
    // Try to delete non-existent chit
    expect(deleteChit({ id: 999 })).rejects.toThrow(/Chit with id 999 not found/i);
  });

  it('should delete chit with null notes', async () => {
    // Create prerequisite data: user and chit group
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: userResult[0].id,
        name: 'Test Group'
      })
      .returning()
      .execute();

    // Create test chit with null notes
    const chitResult = await db.insert(chitsTable)
      .values({
        user_id: userResult[0].id,
        chit_group_id: chitGroupResult[0].id,
        chit_name: 'Test Chit',
        amount: '1500.50',
        start_date: new Date('2024-02-15'),
        notes: null
      })
      .returning()
      .execute();

    const chitId = chitResult[0].id;

    // Delete the chit
    await deleteChit({ id: chitId });

    // Verify chit is deleted
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, chitId))
      .execute();

    expect(chits).toHaveLength(0);
  });

  it('should delete one specific chit among multiple chits', async () => {
    // Create prerequisite data: user and chit group
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: userResult[0].id,
        name: 'Test Group'
      })
      .returning()
      .execute();

    // Create multiple chits
    const chit1Result = await db.insert(chitsTable)
      .values({
        user_id: userResult[0].id,
        chit_group_id: chitGroupResult[0].id,
        chit_name: 'First Chit',
        amount: '1000.00',
        start_date: new Date('2024-01-01'),
        notes: 'First chit'
      })
      .returning()
      .execute();

    const chit2Result = await db.insert(chitsTable)
      .values({
        user_id: userResult[0].id,
        chit_group_id: chitGroupResult[0].id,
        chit_name: 'Second Chit',
        amount: '2000.00',
        start_date: new Date('2024-02-01'),
        notes: 'Second chit'
      })
      .returning()
      .execute();

    // Delete only the first chit
    await deleteChit({ id: chit1Result[0].id });

    // Verify first chit is deleted
    const deletedChits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, chit1Result[0].id))
      .execute();

    expect(deletedChits).toHaveLength(0);

    // Verify second chit still exists
    const remainingChits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, chit2Result[0].id))
      .execute();

    expect(remainingChits).toHaveLength(1);
    expect(remainingChits[0].chit_name).toEqual('Second Chit');
  });
});