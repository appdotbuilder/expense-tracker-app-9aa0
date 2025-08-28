import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, chitGroupsTable, chitsTable } from '../db/schema';
import { type CreateChitInput } from '../schema';
import { createChit } from '../handlers/create_chit';
import { eq } from 'drizzle-orm';

describe('createChit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Create test user and chit group for all tests
  const setupTestData = async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create test chit group
    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: user.id,
        name: 'Family Chit Group'
      })
      .returning()
      .execute();

    const chitGroup = chitGroupResult[0];

    return { user, chitGroup };
  };

  const testInput: CreateChitInput = {
    user_id: 1, // Will be updated with actual user ID
    chit_group_id: 1, // Will be updated with actual chit group ID
    chit_name: 'Monthly Savings Chit',
    amount: 50000.00,
    start_date: new Date('2024-01-01'),
    notes: 'Starting a new savings chit for the year'
  };

  it('should create a chit successfully', async () => {
    const { user, chitGroup } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id
    };

    const result = await createChit(input);

    // Basic field validation
    expect(result.user_id).toEqual(user.id);
    expect(result.chit_group_id).toEqual(chitGroup.id);
    expect(result.chit_name).toEqual('Monthly Savings Chit');
    expect(result.amount).toEqual(50000.00);
    expect(typeof result.amount).toBe('number');
    expect(result.start_date).toEqual(new Date('2024-01-01'));
    expect(result.notes).toEqual('Starting a new savings chit for the year');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save chit to database correctly', async () => {
    const { user, chitGroup } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id
    };

    const result = await createChit(input);

    // Query the database to verify the chit was saved
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, result.id))
      .execute();

    expect(chits).toHaveLength(1);
    expect(chits[0].user_id).toEqual(user.id);
    expect(chits[0].chit_group_id).toEqual(chitGroup.id);
    expect(chits[0].chit_name).toEqual('Monthly Savings Chit');
    expect(parseFloat(chits[0].amount)).toEqual(50000.00);
    expect(chits[0].start_date).toEqual(new Date('2024-01-01'));
    expect(chits[0].notes).toEqual('Starting a new savings chit for the year');
    expect(chits[0].created_at).toBeInstanceOf(Date);
    expect(chits[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle null notes correctly', async () => {
    const { user, chitGroup } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id,
      notes: null
    };

    const result = await createChit(input);

    expect(result.notes).toBeNull();
    expect(result.chit_name).toEqual('Monthly Savings Chit');
    expect(result.amount).toEqual(50000.00);
  });

  it('should handle different amount precision correctly', async () => {
    const { user, chitGroup } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id,
      amount: 1234.56
    };

    const result = await createChit(input);

    expect(result.amount).toEqual(1234.56);
    expect(typeof result.amount).toBe('number');

    // Verify in database
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.id, result.id))
      .execute();

    expect(parseFloat(chits[0].amount)).toEqual(1234.56);
  });

  it('should throw error when user does not exist', async () => {
    const { chitGroup } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: 99999, // Non-existent user ID
      chit_group_id: chitGroup.id
    };

    await expect(createChit(input)).rejects.toThrow(/User with id 99999 does not exist/);
  });

  it('should throw error when chit group does not exist', async () => {
    const { user } = await setupTestData();
    
    const input = {
      ...testInput,
      user_id: user.id,
      chit_group_id: 99999 // Non-existent chit group ID
    };

    await expect(createChit(input)).rejects.toThrow(/Chit group with id 99999 does not exist/);
  });

  it('should throw error when chit group does not belong to user', async () => {
    const { user } = await setupTestData();

    // Create another user with their own chit group
    const anotherUserResult = await db.insert(usersTable)
      .values({
        email: 'another@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Another User'
      })
      .returning()
      .execute();

    const anotherUser = anotherUserResult[0];

    const anotherChitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: anotherUser.id,
        name: 'Another Chit Group'
      })
      .returning()
      .execute();

    const anotherChitGroup = anotherChitGroupResult[0];

    const input = {
      ...testInput,
      user_id: user.id, // First user
      chit_group_id: anotherChitGroup.id // But second user's chit group
    };

    await expect(createChit(input)).rejects.toThrow(
      new RegExp(`Chit group with id ${anotherChitGroup.id} does not belong to user ${user.id}`)
    );
  });

  it('should create multiple chits for same user and group', async () => {
    const { user, chitGroup } = await setupTestData();
    
    const input1 = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id,
      chit_name: 'First Chit'
    };

    const input2 = {
      ...testInput,
      user_id: user.id,
      chit_group_id: chitGroup.id,
      chit_name: 'Second Chit',
      amount: 75000.00
    };

    const result1 = await createChit(input1);
    const result2 = await createChit(input2);

    expect(result1.id).not.toEqual(result2.id);
    expect(result1.chit_name).toEqual('First Chit');
    expect(result2.chit_name).toEqual('Second Chit');
    expect(result1.amount).toEqual(50000.00);
    expect(result2.amount).toEqual(75000.00);

    // Verify both are in database
    const chits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.chit_group_id, chitGroup.id))
      .execute();

    expect(chits).toHaveLength(2);
  });
});