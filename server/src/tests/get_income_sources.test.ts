import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getIncomeSources } from '../handlers/get_income_sources';
import { eq } from 'drizzle-orm';

describe('getIncomeSources', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return income sources for a user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create test income sources
    await db.insert(incomeSourcesTable)
      .values([
        {
          user_id: userId,
          name: 'Salary'
        },
        {
          user_id: userId,
          name: 'Freelance Work'
        }
      ])
      .execute();

    const input: GetUserDataInput = { user_id: userId };
    const result = await getIncomeSources(input);

    expect(result).toHaveLength(2);
    expect(result[0].name).toEqual('Salary');
    expect(result[0].user_id).toEqual(userId);
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    
    expect(result[1].name).toEqual('Freelance Work');
    expect(result[1].user_id).toEqual(userId);
  });

  it('should return empty array for user with no income sources', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    const input: GetUserDataInput = { user_id: userId };
    const result = await getIncomeSources(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return income sources for the specified user', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hash123',
        full_name: 'User 1'
      })
      .returning()
      .execute();
    
    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hash456',
        full_name: 'User 2'
      })
      .returning()
      .execute();
    
    const user1Id = user1Result[0].id;
    const user2Id = user2Result[0].id;

    // Create income sources for both users
    await db.insert(incomeSourcesTable)
      .values([
        {
          user_id: user1Id,
          name: 'User1 Salary'
        },
        {
          user_id: user1Id,
          name: 'User1 Business'
        },
        {
          user_id: user2Id,
          name: 'User2 Salary'
        }
      ])
      .execute();

    // Query for user1's income sources
    const input: GetUserDataInput = { user_id: user1Id };
    const result = await getIncomeSources(input);

    expect(result).toHaveLength(2);
    
    // Verify all returned income sources belong to user1
    result.forEach(incomeSource => {
      expect(incomeSource.user_id).toEqual(user1Id);
    });

    const sourceNames = result.map(source => source.name);
    expect(sourceNames).toContain('User1 Salary');
    expect(sourceNames).toContain('User1 Business');
    expect(sourceNames).not.toContain('User2 Salary');
  });

  it('should return income sources ordered by creation', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create income sources with different names to track order
    await db.insert(incomeSourcesTable)
      .values({
        user_id: userId,
        name: 'First Source'
      })
      .execute();

    // Small delay to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    await db.insert(incomeSourcesTable)
      .values({
        user_id: userId,
        name: 'Second Source'
      })
      .execute();

    const input: GetUserDataInput = { user_id: userId };
    const result = await getIncomeSources(input);

    expect(result).toHaveLength(2);
    
    // Verify timestamps show chronological order
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[1].created_at).toBeInstanceOf(Date);
    expect(result[0].created_at <= result[1].created_at).toBe(true);
  });

  it('should verify data is saved correctly in database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create test income source
    await db.insert(incomeSourcesTable)
      .values({
        user_id: userId,
        name: 'Test Income Source'
      })
      .execute();

    const input: GetUserDataInput = { user_id: userId };
    const result = await getIncomeSources(input);

    // Verify data matches what's in database
    const dbResult = await db.select()
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.user_id, userId))
      .execute();

    expect(result).toHaveLength(dbResult.length);
    expect(result[0].id).toEqual(dbResult[0].id);
    expect(result[0].name).toEqual(dbResult[0].name);
    expect(result[0].user_id).toEqual(dbResult[0].user_id);
    expect(result[0].created_at).toEqual(dbResult[0].created_at);
  });
});