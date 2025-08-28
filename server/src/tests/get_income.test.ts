import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable, incomeTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getIncome } from '../handlers/get_income';
import { eq } from 'drizzle-orm';

describe('getIncome', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testSourceId: number;
  let otherUserId: number;

  beforeEach(async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          full_name: 'Test User'
        },
        {
          email: 'other@example.com',
          password_hash: 'hashedpassword',
          full_name: 'Other User'
        }
      ])
      .returning()
      .execute();

    testUserId = users[0].id;
    otherUserId = users[1].id;

    // Create test income source
    const sources = await db.insert(incomeSourcesTable)
      .values({
        user_id: testUserId,
        name: 'Test Job'
      })
      .returning()
      .execute();

    testSourceId = sources[0].id;
  });

  it('should return empty array when user has no income entries', async () => {
    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);
    
    expect(result).toEqual([]);
  });

  it('should return income entries for specific user', async () => {
    // Create test income entries
    await db.insert(incomeTable)
      .values([
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '2500.00',
          date: new Date('2024-01-15'),
          notes: 'Monthly salary'
        },
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '500.50',
          date: new Date('2024-01-20'),
          notes: 'Bonus payment'
        }
      ])
      .execute();

    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);

    expect(result).toHaveLength(2);
    
    // Check first income entry
    expect(result[0].user_id).toBe(testUserId);
    expect(result[0].source_id).toBe(testSourceId);
    expect(result[0].amount).toBe(2500.00);
    expect(typeof result[0].amount).toBe('number');
    expect(result[0].date).toBeInstanceOf(Date);
    expect(result[0].notes).toBe('Monthly salary');
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
    expect(result[0].id).toBeDefined();

    // Check second income entry
    expect(result[1].user_id).toBe(testUserId);
    expect(result[1].amount).toBe(500.50);
    expect(typeof result[1].amount).toBe('number');
    expect(result[1].notes).toBe('Bonus payment');
  });

  it('should only return income entries for the specified user', async () => {
    // Create income source for other user
    const otherSources = await db.insert(incomeSourcesTable)
      .values({
        user_id: otherUserId,
        name: 'Other Job'
      })
      .returning()
      .execute();

    // Create income entries for both users
    await db.insert(incomeTable)
      .values([
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '1000.00',
          date: new Date('2024-01-15'),
          notes: 'Test user income'
        },
        {
          user_id: otherUserId,
          source_id: otherSources[0].id,
          amount: '2000.00',
          date: new Date('2024-01-15'),
          notes: 'Other user income'
        }
      ])
      .execute();

    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(testUserId);
    expect(result[0].amount).toBe(1000.00);
    expect(result[0].notes).toBe('Test user income');
  });

  it('should handle income entries with null notes', async () => {
    await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testSourceId,
        amount: '1500.75',
        date: new Date('2024-01-15'),
        notes: null
      })
      .execute();

    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);

    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(1500.75);
    expect(result[0].notes).toBeNull();
  });

  it('should save and retrieve income correctly from database', async () => {
    // Create income entry
    const insertResult = await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testSourceId,
        amount: '3000.25',
        date: new Date('2024-01-15'),
        notes: 'Database test'
      })
      .returning()
      .execute();

    // Fetch via handler
    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);

    // Verify data matches
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(insertResult[0].id);
    expect(result[0].amount).toBe(3000.25);
    expect(result[0].notes).toBe('Database test');

    // Verify data exists in database
    const dbResult = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, insertResult[0].id))
      .execute();

    expect(dbResult).toHaveLength(1);
    expect(parseFloat(dbResult[0].amount)).toBe(3000.25);
    expect(dbResult[0].notes).toBe('Database test');
  });

  it('should handle multiple income entries with different amounts correctly', async () => {
    await db.insert(incomeTable)
      .values([
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '0.01', // Test small decimal
          date: new Date('2024-01-15'),
          notes: 'Small amount'
        },
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '999999.99', // Test large amount
          date: new Date('2024-01-16'),
          notes: 'Large amount'
        },
        {
          user_id: testUserId,
          source_id: testSourceId,
          amount: '100.00', // Test whole number
          date: new Date('2024-01-17'),
          notes: 'Round amount'
        }
      ])
      .execute();

    const input: GetUserDataInput = { user_id: testUserId };
    const result = await getIncome(input);

    expect(result).toHaveLength(3);
    
    // Check numeric conversions
    const amounts = result.map(income => income.amount);
    expect(amounts).toContain(0.01);
    expect(amounts).toContain(999999.99);
    expect(amounts).toContain(100.00);

    // Verify all amounts are numbers
    amounts.forEach(amount => {
      expect(typeof amount).toBe('number');
    });
  });
});