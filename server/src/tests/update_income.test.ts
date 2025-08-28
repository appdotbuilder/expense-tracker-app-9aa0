import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable, incomeTable } from '../db/schema';
import { type UpdateIncomeInput } from '../schema';
import { updateIncome } from '../handlers/update_income';
import { eq } from 'drizzle-orm';

describe('updateIncome', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testSourceId: number;
  let testIncomeId: number;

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

    // Create test income source
    const sourceResult = await db.insert(incomeSourcesTable)
      .values({
        user_id: testUserId,
        name: 'Test Source'
      })
      .returning()
      .execute();
    testSourceId = sourceResult[0].id;

    // Create test income record
    const incomeResult = await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testSourceId,
        amount: '1000.50',
        date: new Date('2024-01-01'),
        notes: 'Initial notes'
      })
      .returning()
      .execute();
    testIncomeId = incomeResult[0].id;
  });

  it('should update income with all fields', async () => {
    // Create another income source for testing source_id update
    const newSourceResult = await db.insert(incomeSourcesTable)
      .values({
        user_id: testUserId,
        name: 'New Source'
      })
      .returning()
      .execute();
    const newSourceId = newSourceResult[0].id;

    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      source_id: newSourceId,
      amount: 1500.75,
      date: new Date('2024-02-01'),
      notes: 'Updated notes'
    };

    const result = await updateIncome(updateInput);

    // Verify returned data
    expect(result.id).toEqual(testIncomeId);
    expect(result.user_id).toEqual(testUserId);
    expect(result.source_id).toEqual(newSourceId);
    expect(result.amount).toEqual(1500.75);
    expect(typeof result.amount).toEqual('number');
    expect(result.date).toEqual(new Date('2024-02-01'));
    expect(result.notes).toEqual('Updated notes');
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should update income with partial fields', async () => {
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      amount: 2000.25
    };

    const result = await updateIncome(updateInput);

    // Verify only amount was updated
    expect(result.id).toEqual(testIncomeId);
    expect(result.user_id).toEqual(testUserId);
    expect(result.source_id).toEqual(testSourceId); // Should remain unchanged
    expect(result.amount).toEqual(2000.25);
    expect(result.date).toEqual(new Date('2024-01-01')); // Should remain unchanged
    expect(result.notes).toEqual('Initial notes'); // Should remain unchanged
  });

  it('should update notes to null', async () => {
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      notes: null
    };

    const result = await updateIncome(updateInput);

    expect(result.notes).toBeNull();
    expect(result.amount).toEqual(1000.50); // Other fields unchanged
  });

  it('should update only date field', async () => {
    const newDate = new Date('2024-03-15');
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      date: newDate
    };

    const result = await updateIncome(updateInput);

    expect(result.date).toEqual(newDate);
    expect(result.amount).toEqual(1000.50); // Other fields unchanged
    expect(result.source_id).toEqual(testSourceId);
  });

  it('should save updated income to database', async () => {
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      amount: 750.25,
      notes: 'Database test notes'
    };

    await updateIncome(updateInput);

    // Verify database was updated
    const dbRecord = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, testIncomeId))
      .execute();

    expect(dbRecord).toHaveLength(1);
    expect(parseFloat(dbRecord[0].amount)).toEqual(750.25);
    expect(dbRecord[0].notes).toEqual('Database test notes');
    expect(dbRecord[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when income record not found', async () => {
    const updateInput: UpdateIncomeInput = {
      id: 999999,
      amount: 100.00
    };

    expect(updateIncome(updateInput)).rejects.toThrow(/Income record with id 999999 not found/i);
  });

  it('should throw error when source_id does not exist', async () => {
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      source_id: 999999
    };

    expect(updateIncome(updateInput)).rejects.toThrow(/Income source with id 999999 not found/i);
  });

  it('should throw error when source_id belongs to different user', async () => {
    // Create another user and income source
    const anotherUserResult = await db.insert(usersTable)
      .values({
        email: 'other@example.com',
        password_hash: 'hashed_password',
        full_name: 'Other User'
      })
      .returning()
      .execute();
    const anotherUserId = anotherUserResult[0].id;

    const otherSourceResult = await db.insert(incomeSourcesTable)
      .values({
        user_id: anotherUserId,
        name: 'Other Source'
      })
      .returning()
      .execute();
    const otherSourceId = otherSourceResult[0].id;

    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      source_id: otherSourceId
    };

    expect(updateIncome(updateInput)).rejects.toThrow(/does not belong to user/i);
  });

  it('should handle large monetary amounts correctly', async () => {
    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      amount: 99999.99
    };

    const result = await updateIncome(updateInput);

    expect(result.amount).toEqual(99999.99);
    expect(typeof result.amount).toEqual('number');

    // Verify in database
    const dbRecord = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, testIncomeId))
      .execute();

    expect(parseFloat(dbRecord[0].amount)).toEqual(99999.99);
  });

  it('should update updated_at timestamp', async () => {
    // Get original updated_at
    const originalRecord = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, testIncomeId))
      .execute();
    const originalUpdatedAt = originalRecord[0].updated_at;

    // Wait a bit to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const updateInput: UpdateIncomeInput = {
      id: testIncomeId,
      amount: 500.00
    };

    const result = await updateIncome(updateInput);

    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });
});