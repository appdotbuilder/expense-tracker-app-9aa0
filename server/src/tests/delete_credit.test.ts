import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, creditorsTable, creditsTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type DeleteRecordInput } from '../schema';
import { deleteCredit } from '../handlers/delete_credit';

describe('deleteCredit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a credit record', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Test Creditor',
        contact_info: '123-456-7890'
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    // Create test credit
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '1000.50',
        due_date: new Date('2024-12-31'),
        notes: 'Test credit',
        is_paid: false
      })
      .returning()
      .execute();

    const creditId = creditResult[0].id;

    const input: DeleteRecordInput = {
      id: creditId
    };

    // Delete the credit
    await deleteCredit(input);

    // Verify credit was deleted
    const credits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, creditId))
      .execute();

    expect(credits).toHaveLength(0);
  });

  it('should throw error when credit does not exist', async () => {
    const input: DeleteRecordInput = {
      id: 999999 // Non-existent ID
    };

    await expect(deleteCredit(input)).rejects.toThrow(/Credit with id 999999 not found/i);
  });

  it('should not affect other credits when deleting one', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Test Creditor',
        contact_info: '123-456-7890'
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    // Create two test credits
    const credit1Result = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '1000.00',
        due_date: new Date('2024-12-31'),
        notes: 'First credit',
        is_paid: false
      })
      .returning()
      .execute();

    const credit2Result = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '2000.00',
        due_date: new Date('2025-01-31'),
        notes: 'Second credit',
        is_paid: true
      })
      .returning()
      .execute();

    const credit1Id = credit1Result[0].id;
    const credit2Id = credit2Result[0].id;

    const input: DeleteRecordInput = {
      id: credit1Id
    };

    // Delete the first credit
    await deleteCredit(input);

    // Verify first credit was deleted
    const deletedCredit = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, credit1Id))
      .execute();

    expect(deletedCredit).toHaveLength(0);

    // Verify second credit still exists
    const remainingCredit = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, credit2Id))
      .execute();

    expect(remainingCredit).toHaveLength(1);
    expect(remainingCredit[0].notes).toEqual('Second credit');
    expect(parseFloat(remainingCredit[0].amount)).toEqual(2000.00);
    expect(remainingCredit[0].is_paid).toEqual(true);
  });

  it('should handle deletion of paid vs unpaid credits', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Test Creditor',
        contact_info: null
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    // Create a paid credit
    const paidCreditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '500.75',
        due_date: new Date('2024-01-15'),
        notes: null,
        is_paid: true
      })
      .returning()
      .execute();

    const paidCreditId = paidCreditResult[0].id;

    const input: DeleteRecordInput = {
      id: paidCreditId
    };

    // Delete the paid credit
    await deleteCredit(input);

    // Verify paid credit was deleted
    const credits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, paidCreditId))
      .execute();

    expect(credits).toHaveLength(0);
  });

  it('should handle deletion with null notes and contact_info', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test creditor with null contact_info
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Anonymous Creditor',
        contact_info: null
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    // Create test credit with null notes
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '123.45',
        due_date: new Date('2024-06-15'),
        notes: null,
        is_paid: false
      })
      .returning()
      .execute();

    const creditId = creditResult[0].id;

    const input: DeleteRecordInput = {
      id: creditId
    };

    // Should successfully delete credit with null notes
    await deleteCredit(input);

    // Verify credit was deleted
    const credits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, creditId))
      .execute();

    expect(credits).toHaveLength(0);
  });
});