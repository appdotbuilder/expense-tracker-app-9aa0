import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable, incomeTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { deleteIncome } from '../handlers/delete_income';
import { eq } from 'drizzle-orm';

describe('deleteIncome', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let userId: number;
  let sourceId: number;
  let incomeId: number;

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
    userId = userResult[0].id;

    // Create test income source
    const sourceResult = await db.insert(incomeSourcesTable)
      .values({
        user_id: userId,
        name: 'Test Source'
      })
      .returning()
      .execute();
    sourceId = sourceResult[0].id;

    // Create test income record
    const incomeResult = await db.insert(incomeTable)
      .values({
        user_id: userId,
        source_id: sourceId,
        amount: '1500.00',
        date: new Date('2024-01-15'),
        notes: 'Test income'
      })
      .returning()
      .execute();
    incomeId = incomeResult[0].id;
  });

  it('should delete an existing income record', async () => {
    const input: DeleteRecordInput = {
      id: incomeId
    };

    await deleteIncome(input);

    // Verify income record was deleted
    const incomeRecords = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, incomeId))
      .execute();

    expect(incomeRecords).toHaveLength(0);
  });

  it('should throw error when income record does not exist', async () => {
    const nonExistentId = 99999;
    const input: DeleteRecordInput = {
      id: nonExistentId
    };

    await expect(deleteIncome(input)).rejects.toThrow(/Income record with id 99999 not found/i);
  });

  it('should not affect other income records when deleting one', async () => {
    // Create another income record
    const anotherIncomeResult = await db.insert(incomeTable)
      .values({
        user_id: userId,
        source_id: sourceId,
        amount: '2000.00',
        date: new Date('2024-01-20'),
        notes: 'Another income'
      })
      .returning()
      .execute();
    const anotherIncomeId = anotherIncomeResult[0].id;

    const input: DeleteRecordInput = {
      id: incomeId
    };

    await deleteIncome(input);

    // Verify original income was deleted
    const deletedIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, incomeId))
      .execute();
    expect(deletedIncome).toHaveLength(0);

    // Verify other income record still exists
    const remainingIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, anotherIncomeId))
      .execute();
    expect(remainingIncome).toHaveLength(1);
    expect(remainingIncome[0].id).toBe(anotherIncomeId);
    expect(parseFloat(remainingIncome[0].amount)).toBe(2000.00);
  });

  it('should handle deletion of income with various field types', async () => {
    // Create income with different field values
    const specialIncomeResult = await db.insert(incomeTable)
      .values({
        user_id: userId,
        source_id: sourceId,
        amount: '999.99',
        date: new Date('2024-12-31T23:59:59'),
        notes: null // Test null notes
      })
      .returning()
      .execute();
    const specialIncomeId = specialIncomeResult[0].id;

    const input: DeleteRecordInput = {
      id: specialIncomeId
    };

    await deleteIncome(input);

    // Verify deletion was successful
    const deletedIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, specialIncomeId))
      .execute();
    expect(deletedIncome).toHaveLength(0);
  });

  it('should handle multiple delete operations in sequence', async () => {
    // Create multiple income records
    const income1Result = await db.insert(incomeTable)
      .values({
        user_id: userId,
        source_id: sourceId,
        amount: '500.00',
        date: new Date('2024-01-01'),
        notes: 'Income 1'
      })
      .returning()
      .execute();

    const income2Result = await db.insert(incomeTable)
      .values({
        user_id: userId,
        source_id: sourceId,
        amount: '750.00',
        date: new Date('2024-01-02'),
        notes: 'Income 2'
      })
      .returning()
      .execute();

    const income1Id = income1Result[0].id;
    const income2Id = income2Result[0].id;

    // Delete first income
    await deleteIncome({ id: income1Id });

    // Verify first is deleted
    const deletedIncome1 = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, income1Id))
      .execute();
    expect(deletedIncome1).toHaveLength(0);

    // Delete second income
    await deleteIncome({ id: income2Id });

    // Verify second is deleted
    const deletedIncome2 = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, income2Id))
      .execute();
    expect(deletedIncome2).toHaveLength(0);

    // Verify original test income still exists
    const originalIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, incomeId))
      .execute();
    expect(originalIncome).toHaveLength(1);
  });
});