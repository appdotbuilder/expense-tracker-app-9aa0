import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable, incomeTable } from '../db/schema';
import { type CreateIncomeInput } from '../schema';
import { createIncome } from '../handlers/create_income';
import { eq } from 'drizzle-orm';

// Test users and income sources setup
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashedpassword',
  full_name: 'Test User'
};

const testIncomeSource = {
  name: 'Test Job'
};

const testIncomeInput: CreateIncomeInput = {
  user_id: 1, // Will be updated after user creation
  source_id: 1, // Will be updated after source creation
  amount: 2500.50,
  date: new Date('2024-01-15'),
  notes: 'January salary'
};

describe('createIncome', () => {
  let userId: number;
  let sourceId: number;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    userId = userResult[0].id;

    // Create test income source
    const sourceResult = await db.insert(incomeSourcesTable)
      .values({
        ...testIncomeSource,
        user_id: userId
      })
      .returning()
      .execute();
    sourceId = sourceResult[0].id;

    // Update test input with actual IDs
    testIncomeInput.user_id = userId;
    testIncomeInput.source_id = sourceId;
  });

  afterEach(resetDB);

  it('should create an income record', async () => {
    const result = await createIncome(testIncomeInput);

    // Basic field validation
    expect(result.user_id).toEqual(userId);
    expect(result.source_id).toEqual(sourceId);
    expect(result.amount).toEqual(2500.50);
    expect(typeof result.amount).toBe('number');
    expect(result.date).toEqual(testIncomeInput.date);
    expect(result.notes).toEqual('January salary');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save income to database', async () => {
    const result = await createIncome(testIncomeInput);

    // Query database to verify record was saved
    const incomeRecords = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, result.id))
      .execute();

    expect(incomeRecords).toHaveLength(1);
    expect(incomeRecords[0].user_id).toEqual(userId);
    expect(incomeRecords[0].source_id).toEqual(sourceId);
    expect(parseFloat(incomeRecords[0].amount)).toEqual(2500.50);
    expect(incomeRecords[0].date).toEqual(testIncomeInput.date);
    expect(incomeRecords[0].notes).toEqual('January salary');
    expect(incomeRecords[0].created_at).toBeInstanceOf(Date);
    expect(incomeRecords[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle null notes', async () => {
    const inputWithNullNotes = {
      ...testIncomeInput,
      notes: null
    };

    const result = await createIncome(inputWithNullNotes);

    expect(result.notes).toBeNull();
    expect(result.amount).toEqual(2500.50);
    expect(typeof result.amount).toBe('number');
  });

  it('should handle large amounts correctly', async () => {
    const inputWithLargeAmount = {
      ...testIncomeInput,
      amount: 99999.99
    };

    const result = await createIncome(inputWithLargeAmount);

    expect(result.amount).toEqual(99999.99);
    expect(typeof result.amount).toBe('number');

    // Verify in database
    const dbRecord = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, result.id))
      .execute();

    expect(parseFloat(dbRecord[0].amount)).toEqual(99999.99);
  });

  it('should throw error when user does not exist', async () => {
    const inputWithInvalidUser = {
      ...testIncomeInput,
      user_id: 99999
    };

    await expect(createIncome(inputWithInvalidUser)).rejects.toThrow(/user not found/i);
  });

  it('should throw error when income source does not exist', async () => {
    const inputWithInvalidSource = {
      ...testIncomeInput,
      source_id: 99999
    };

    await expect(createIncome(inputWithInvalidSource)).rejects.toThrow(/income source not found/i);
  });

  it('should throw error when income source belongs to different user', async () => {
    // Create another user
    const anotherUserResult = await db.insert(usersTable)
      .values({
        email: 'another@example.com',
        password_hash: 'hashedpassword2',
        full_name: 'Another User'
      })
      .returning()
      .execute();
    const anotherUserId = anotherUserResult[0].id;

    // Create income source for the other user
    const anotherSourceResult = await db.insert(incomeSourcesTable)
      .values({
        name: 'Another Job',
        user_id: anotherUserId
      })
      .returning()
      .execute();
    const anotherSourceId = anotherSourceResult[0].id;

    // Try to create income with original user but other user's source
    const inputWithWrongUserSource = {
      ...testIncomeInput,
      source_id: anotherSourceId
    };

    await expect(createIncome(inputWithWrongUserSource)).rejects.toThrow(/income source does not belong to the specified user/i);
  });

  it('should handle different date formats', async () => {
    const inputWithDifferentDate = {
      ...testIncomeInput,
      date: new Date('2024-12-31T23:59:59.999Z')
    };

    const result = await createIncome(inputWithDifferentDate);

    expect(result.date).toEqual(inputWithDifferentDate.date);
    expect(result.amount).toEqual(2500.50);
    expect(typeof result.amount).toBe('number');
  });

  it('should create multiple income records for same user', async () => {
    // Create first income
    const firstIncome = await createIncome(testIncomeInput);

    // Create second income with different amount and date
    const secondIncomeInput = {
      ...testIncomeInput,
      amount: 1500.75,
      date: new Date('2024-01-30'),
      notes: 'Bonus payment'
    };
    const secondIncome = await createIncome(secondIncomeInput);

    // Verify both exist
    expect(firstIncome.id).not.toEqual(secondIncome.id);
    expect(firstIncome.amount).toEqual(2500.50);
    expect(secondIncome.amount).toEqual(1500.75);
    expect(typeof firstIncome.amount).toBe('number');
    expect(typeof secondIncome.amount).toBe('number');

    // Verify both are in database
    const allIncomes = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.user_id, userId))
      .execute();

    expect(allIncomes).toHaveLength(2);
  });
});