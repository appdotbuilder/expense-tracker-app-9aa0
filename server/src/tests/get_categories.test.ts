import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getCategories } from '../handlers/get_categories';
import { eq } from 'drizzle-orm';

describe('getCategories', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId1: number;
  let testUserId2: number;

  beforeEach(async () => {
    // Create test users first
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'user1@test.com',
          password_hash: 'hash1',
          full_name: 'Test User 1'
        },
        {
          email: 'user2@test.com', 
          password_hash: 'hash2',
          full_name: 'Test User 2'
        }
      ])
      .returning()
      .execute();

    testUserId1 = users[0].id;
    testUserId2 = users[1].id;
  });

  it('should return empty array when user has no categories', async () => {
    const input: GetUserDataInput = {
      user_id: testUserId1
    };

    const result = await getCategories(input);

    expect(result).toEqual([]);
  });

  it('should return all categories for a specific user', async () => {
    // Create categories for user 1
    await db.insert(categoriesTable)
      .values([
        {
          user_id: testUserId1,
          name: 'Food',
          type: 'expense'
        },
        {
          user_id: testUserId1,
          name: 'Transportation',
          type: 'expense'
        },
        {
          user_id: testUserId1,
          name: 'Salary',
          type: 'income'
        }
      ])
      .execute();

    const input: GetUserDataInput = {
      user_id: testUserId1
    };

    const result = await getCategories(input);

    expect(result).toHaveLength(3);
    expect(result[0].name).toBe('Food');
    expect(result[0].type).toBe('expense');
    expect(result[0].user_id).toBe(testUserId1);
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);

    expect(result[1].name).toBe('Transportation');
    expect(result[1].type).toBe('expense');
    expect(result[1].user_id).toBe(testUserId1);

    expect(result[2].name).toBe('Salary');
    expect(result[2].type).toBe('income');
    expect(result[2].user_id).toBe(testUserId1);
  });

  it('should only return categories for the specified user', async () => {
    // Create categories for both users
    await db.insert(categoriesTable)
      .values([
        {
          user_id: testUserId1,
          name: 'User 1 Food',
          type: 'expense'
        },
        {
          user_id: testUserId1,
          name: 'User 1 Income',
          type: 'income'
        },
        {
          user_id: testUserId2,
          name: 'User 2 Food',
          type: 'expense'
        },
        {
          user_id: testUserId2,
          name: 'User 2 Entertainment',
          type: 'expense'
        }
      ])
      .execute();

    const input: GetUserDataInput = {
      user_id: testUserId1
    };

    const result = await getCategories(input);

    expect(result).toHaveLength(2);
    expect(result.every(category => category.user_id === testUserId1)).toBe(true);
    expect(result.map(category => category.name)).toEqual(['User 1 Food', 'User 1 Income']);
  });

  it('should return categories with correct data types', async () => {
    await db.insert(categoriesTable)
      .values({
        user_id: testUserId1,
        name: 'Test Category',
        type: 'expense'
      })
      .execute();

    const input: GetUserDataInput = {
      user_id: testUserId1
    };

    const result = await getCategories(input);

    expect(result).toHaveLength(1);
    const category = result[0];
    
    expect(typeof category.id).toBe('number');
    expect(typeof category.user_id).toBe('number');
    expect(typeof category.name).toBe('string');
    expect(['expense', 'income']).toContain(category.type);
    expect(category.created_at).toBeInstanceOf(Date);
  });

  it('should verify data is saved correctly in database', async () => {
    await db.insert(categoriesTable)
      .values({
        user_id: testUserId1,
        name: 'Database Test Category',
        type: 'income'
      })
      .execute();

    const input: GetUserDataInput = {
      user_id: testUserId1
    };

    const result = await getCategories(input);

    // Verify against database
    const dbCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.user_id, testUserId1))
      .execute();

    expect(result).toHaveLength(1);
    expect(dbCategories).toHaveLength(1);
    expect(result[0].id).toBe(dbCategories[0].id);
    expect(result[0].name).toBe(dbCategories[0].name);
    expect(result[0].type).toBe(dbCategories[0].type);
    expect(result[0].user_id).toBe(dbCategories[0].user_id);
  });
});