import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, chitGroupsTable, chitsTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getChits } from '../handlers/get_chits';
import { eq } from 'drizzle-orm';

describe('getChits', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should fetch all chits for a specific user', async () => {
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

    // Create chit group
    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: user.id,
        name: 'Family Chit Group'
      })
      .returning()
      .execute();
    const chitGroup = chitGroupResult[0];

    // Create test chits
    const chitData = [
      {
        user_id: user.id,
        chit_group_id: chitGroup.id,
        chit_name: 'Monthly Savings Chit',
        amount: '5000.00',
        start_date: new Date('2024-01-01'),
        notes: 'Monthly savings chit for family'
      },
      {
        user_id: user.id,
        chit_group_id: chitGroup.id,
        chit_name: 'Education Chit',
        amount: '10000.50',
        start_date: new Date('2024-02-01'),
        notes: null
      }
    ];

    await db.insert(chitsTable).values(chitData).execute();

    const input: GetUserDataInput = { user_id: user.id };
    const result = await getChits(input);

    expect(result).toHaveLength(2);
    
    // Verify first chit
    const firstChit = result.find(c => c.chit_name === 'Monthly Savings Chit');
    expect(firstChit).toBeDefined();
    expect(firstChit!.user_id).toEqual(user.id);
    expect(firstChit!.chit_group_id).toEqual(chitGroup.id);
    expect(firstChit!.amount).toEqual(5000.00);
    expect(typeof firstChit!.amount).toBe('number');
    expect(firstChit!.start_date).toBeInstanceOf(Date);
    expect(firstChit!.notes).toEqual('Monthly savings chit for family');
    expect(firstChit!.created_at).toBeInstanceOf(Date);
    expect(firstChit!.updated_at).toBeInstanceOf(Date);
    expect(firstChit!.id).toBeDefined();

    // Verify second chit
    const secondChit = result.find(c => c.chit_name === 'Education Chit');
    expect(secondChit).toBeDefined();
    expect(secondChit!.user_id).toEqual(user.id);
    expect(secondChit!.chit_group_id).toEqual(chitGroup.id);
    expect(secondChit!.amount).toEqual(10000.50);
    expect(typeof secondChit!.amount).toBe('number');
    expect(secondChit!.start_date).toBeInstanceOf(Date);
    expect(secondChit!.notes).toBeNull();
  });

  it('should return empty array when user has no chits', async () => {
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

    const input: GetUserDataInput = { user_id: user.id };
    const result = await getChits(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return chits for the specified user', async () => {
    // Create first user
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashedpassword',
        full_name: 'User One'
      })
      .returning()
      .execute();
    const user1 = user1Result[0];

    // Create second user
    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashedpassword',
        full_name: 'User Two'
      })
      .returning()
      .execute();
    const user2 = user2Result[0];

    // Create chit groups for both users
    const chitGroup1Result = await db.insert(chitGroupsTable)
      .values({
        user_id: user1.id,
        name: 'User 1 Group'
      })
      .returning()
      .execute();
    const chitGroup1 = chitGroup1Result[0];

    const chitGroup2Result = await db.insert(chitGroupsTable)
      .values({
        user_id: user2.id,
        name: 'User 2 Group'
      })
      .returning()
      .execute();
    const chitGroup2 = chitGroup2Result[0];

    // Create chits for both users
    await db.insert(chitsTable).values([
      {
        user_id: user1.id,
        chit_group_id: chitGroup1.id,
        chit_name: 'User 1 Chit',
        amount: '3000.00',
        start_date: new Date('2024-01-01'),
        notes: 'User 1 chit'
      },
      {
        user_id: user2.id,
        chit_group_id: chitGroup2.id,
        chit_name: 'User 2 Chit',
        amount: '4000.00',
        start_date: new Date('2024-01-01'),
        notes: 'User 2 chit'
      }
    ]).execute();

    // Get chits for user 1
    const input1: GetUserDataInput = { user_id: user1.id };
    const result1 = await getChits(input1);

    expect(result1).toHaveLength(1);
    expect(result1[0].user_id).toEqual(user1.id);
    expect(result1[0].chit_name).toEqual('User 1 Chit');

    // Get chits for user 2
    const input2: GetUserDataInput = { user_id: user2.id };
    const result2 = await getChits(input2);

    expect(result2).toHaveLength(1);
    expect(result2[0].user_id).toEqual(user2.id);
    expect(result2[0].chit_name).toEqual('User 2 Chit');
  });

  it('should handle multiple chits across different chit groups', async () => {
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

    // Create multiple chit groups
    const chitGroup1Result = await db.insert(chitGroupsTable)
      .values({
        user_id: user.id,
        name: 'Family Group'
      })
      .returning()
      .execute();
    const chitGroup1 = chitGroup1Result[0];

    const chitGroup2Result = await db.insert(chitGroupsTable)
      .values({
        user_id: user.id,
        name: 'Friends Group'
      })
      .returning()
      .execute();
    const chitGroup2 = chitGroup2Result[0];

    // Create chits in different groups
    await db.insert(chitsTable).values([
      {
        user_id: user.id,
        chit_group_id: chitGroup1.id,
        chit_name: 'Family Savings',
        amount: '2000.00',
        start_date: new Date('2024-01-01'),
        notes: 'Family chit'
      },
      {
        user_id: user.id,
        chit_group_id: chitGroup2.id,
        chit_name: 'Friends Travel',
        amount: '1500.75',
        start_date: new Date('2024-02-01'),
        notes: 'Travel fund'
      },
      {
        user_id: user.id,
        chit_group_id: chitGroup1.id,
        chit_name: 'Emergency Fund',
        amount: '5000.25',
        start_date: new Date('2024-03-01'),
        notes: null
      }
    ]).execute();

    const input: GetUserDataInput = { user_id: user.id };
    const result = await getChits(input);

    expect(result).toHaveLength(3);

    // Verify chits from both groups are returned
    const familyChits = result.filter(c => c.chit_group_id === chitGroup1.id);
    const friendsChits = result.filter(c => c.chit_group_id === chitGroup2.id);

    expect(familyChits).toHaveLength(2);
    expect(friendsChits).toHaveLength(1);

    // Verify all amounts are properly converted to numbers
    result.forEach(chit => {
      expect(typeof chit.amount).toBe('number');
    });
  });

  it('should verify chit data is saved correctly in database', async () => {
    // Create test user and chit group
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const user = userResult[0];

    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: user.id,
        name: 'Test Group'
      })
      .returning()
      .execute();
    const chitGroup = chitGroupResult[0];

    // Create and get chit
    await db.insert(chitsTable).values({
      user_id: user.id,
      chit_group_id: chitGroup.id,
      chit_name: 'Verification Chit',
      amount: '7500.99',
      start_date: new Date('2024-01-15'),
      notes: 'Test verification'
    }).execute();

    const input: GetUserDataInput = { user_id: user.id };
    const result = await getChits(input);

    expect(result).toHaveLength(1);

    // Verify data integrity with direct database query
    const dbChits = await db.select()
      .from(chitsTable)
      .where(eq(chitsTable.user_id, user.id))
      .execute();

    expect(dbChits).toHaveLength(1);
    expect(parseFloat(dbChits[0].amount)).toEqual(7500.99);
    expect(dbChits[0].chit_name).toEqual('Verification Chit');
    expect(dbChits[0].user_id).toEqual(user.id);
    expect(dbChits[0].chit_group_id).toEqual(chitGroup.id);
  });
});