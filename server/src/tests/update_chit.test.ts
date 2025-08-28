import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, chitGroupsTable, chitsTable } from '../db/schema';
import { type UpdateChitInput } from '../schema';
import { updateChit } from '../handlers/update_chit';
import { eq } from 'drizzle-orm';

describe('updateChit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testChitGroupId: number;
  let testChitId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test chit group
    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: testUserId,
        name: 'Test Chit Group'
      })
      .returning()
      .execute();
    testChitGroupId = chitGroupResult[0].id;

    // Create test chit
    const chitResult = await db.insert(chitsTable)
      .values({
        user_id: testUserId,
        chit_group_id: testChitGroupId,
        chit_name: 'Original Chit',
        amount: '1000.00',
        start_date: new Date('2024-01-01'),
        notes: 'Original notes'
      })
      .returning()
      .execute();
    testChitId = chitResult[0].id;
  });

  it('should update chit name', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      chit_name: 'Updated Chit Name'
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.chit_name).toEqual('Updated Chit Name');
    expect(result.user_id).toEqual(testUserId);
    expect(result.chit_group_id).toEqual(testChitGroupId);
    expect(result.amount).toEqual(1000);
    expect(result.start_date).toEqual(new Date('2024-01-01'));
    expect(result.notes).toEqual('Original notes');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update chit amount', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      amount: 2500.50
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.amount).toEqual(2500.50);
    expect(typeof result.amount).toBe('number');
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update chit group', async () => {
    // Create another chit group
    const anotherGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: testUserId,
        name: 'Another Chit Group'
      })
      .returning()
      .execute();
    const anotherGroupId = anotherGroupResult[0].id;

    const input: UpdateChitInput = {
      id: testChitId,
      chit_group_id: anotherGroupId
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.chit_group_id).toEqual(anotherGroupId);
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.amount).toEqual(1000);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update start date', async () => {
    const newDate = new Date('2024-06-15');
    const input: UpdateChitInput = {
      id: testChitId,
      start_date: newDate
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.start_date).toEqual(newDate);
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.amount).toEqual(1000);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update notes', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      notes: 'Updated notes content'
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.notes).toEqual('Updated notes content');
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.amount).toEqual(1000);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should set notes to null', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      notes: null
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.notes).toBeNull();
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.amount).toEqual(1000);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update multiple fields at once', async () => {
    const newDate = new Date('2024-12-25');
    const input: UpdateChitInput = {
      id: testChitId,
      chit_name: 'Christmas Chit',
      amount: 5000.75,
      start_date: newDate,
      notes: 'Holiday special chit'
    };

    const result = await updateChit(input);

    expect(result.id).toEqual(testChitId);
    expect(result.chit_name).toEqual('Christmas Chit');
    expect(result.amount).toEqual(5000.75);
    expect(typeof result.amount).toBe('number');
    expect(result.start_date).toEqual(newDate);
    expect(result.notes).toEqual('Holiday special chit');
    expect(result.user_id).toEqual(testUserId);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save changes to database', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      chit_name: 'Database Updated Chit',
      amount: 3333.33
    };

    await updateChit(input);

    // Verify changes are persisted in database
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, testChitId))
      .execute();

    expect(chits).toHaveLength(1);
    expect(chits[0].chit_name).toEqual('Database Updated Chit');
    expect(parseFloat(chits[0].amount)).toEqual(3333.33);
    expect(chits[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when chit not found', async () => {
    const input: UpdateChitInput = {
      id: 99999,
      chit_name: 'Non-existent Chit'
    };

    await expect(updateChit(input)).rejects.toThrow(/chit not found/i);
  });

  it('should handle partial updates correctly', async () => {
    // Update only one field
    const input: UpdateChitInput = {
      id: testChitId,
      amount: 777.77
    };

    const result = await updateChit(input);

    // Verify only the specified field was updated, others remain unchanged
    expect(result.amount).toEqual(777.77);
    expect(result.chit_name).toEqual('Original Chit');
    expect(result.start_date).toEqual(new Date('2024-01-01'));
    expect(result.notes).toEqual('Original notes');
    expect(result.chit_group_id).toEqual(testChitGroupId);
    expect(result.user_id).toEqual(testUserId);
  });

  it('should update with zero amount', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      amount: 0
    };

    const result = await updateChit(input);

    expect(result.amount).toEqual(0);
    expect(typeof result.amount).toBe('number');
  });

  it('should handle decimal amounts correctly', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      amount: 123.45
    };

    const result = await updateChit(input);

    expect(result.amount).toEqual(123.45);
    expect(typeof result.amount).toBe('number');
  });

  it('should round amounts to 2 decimal places (database precision)', async () => {
    const input: UpdateChitInput = {
      id: testChitId,
      amount: 123.456 // This should be rounded to 123.46 by the database
    };

    const result = await updateChit(input);

    expect(result.amount).toEqual(123.46); // Database rounds to 2 decimal places
    expect(typeof result.amount).toBe('number');
  });
});