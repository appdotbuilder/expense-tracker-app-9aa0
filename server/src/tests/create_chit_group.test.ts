import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { chitGroupsTable, usersTable } from '../db/schema';
import { type CreateChitGroupInput } from '../schema';
import { createChitGroup } from '../handlers/create_chit_group';
import { eq } from 'drizzle-orm';

describe('createChitGroup', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  const createTestUser = async () => {
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    return userResult[0];
  };

  it('should create a chit group', async () => {
    const testUser = await createTestUser();

    const testInput: CreateChitGroupInput = {
      user_id: testUser.id,
      name: 'Investment Club'
    };

    const result = await createChitGroup(testInput);

    // Basic field validation
    expect(result.name).toEqual('Investment Club');
    expect(result.user_id).toEqual(testUser.id);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save chit group to database', async () => {
    const testUser = await createTestUser();

    const testInput: CreateChitGroupInput = {
      user_id: testUser.id,
      name: 'Savings Group'
    };

    const result = await createChitGroup(testInput);

    // Query database to verify record was saved
    const chitGroups = await db.select()
      .from(chitGroupsTable)
      .where(eq(chitGroupsTable.id, result.id))
      .execute();

    expect(chitGroups).toHaveLength(1);
    expect(chitGroups[0].name).toEqual('Savings Group');
    expect(chitGroups[0].user_id).toEqual(testUser.id);
    expect(chitGroups[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    const testInput: CreateChitGroupInput = {
      user_id: 999, // Non-existent user ID
      name: 'Invalid Group'
    };

    await expect(createChitGroup(testInput)).rejects.toThrow(/User with id 999 does not exist/i);
  });

  it('should create multiple chit groups for same user', async () => {
    const testUser = await createTestUser();

    const input1: CreateChitGroupInput = {
      user_id: testUser.id,
      name: 'Group One'
    };

    const input2: CreateChitGroupInput = {
      user_id: testUser.id,
      name: 'Group Two'
    };

    const result1 = await createChitGroup(input1);
    const result2 = await createChitGroup(input2);

    // Both groups should be created successfully
    expect(result1.name).toEqual('Group One');
    expect(result2.name).toEqual('Group Two');
    expect(result1.user_id).toEqual(testUser.id);
    expect(result2.user_id).toEqual(testUser.id);
    expect(result1.id).not.toEqual(result2.id);

    // Verify both groups exist in database
    const chitGroups = await db.select()
      .from(chitGroupsTable)
      .where(eq(chitGroupsTable.user_id, testUser.id))
      .execute();

    expect(chitGroups).toHaveLength(2);
    const groupNames = chitGroups.map(group => group.name).sort();
    expect(groupNames).toEqual(['Group One', 'Group Two']);
  });

  it('should handle special characters in group name', async () => {
    const testUser = await createTestUser();

    const testInput: CreateChitGroupInput = {
      user_id: testUser.id,
      name: 'Friends & Family Chit (₹50,000)'
    };

    const result = await createChitGroup(testInput);

    expect(result.name).toEqual('Friends & Family Chit (₹50,000)');
    expect(result.user_id).toEqual(testUser.id);

    // Verify in database
    const chitGroups = await db.select()
      .from(chitGroupsTable)
      .where(eq(chitGroupsTable.id, result.id))
      .execute();

    expect(chitGroups[0].name).toEqual('Friends & Family Chit (₹50,000)');
  });
});