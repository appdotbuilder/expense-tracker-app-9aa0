import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, creditorsTable, creditsTable } from '../db/schema';
import { type CreateCreditInput } from '../schema';
import { createCredit } from '../handlers/create_credit';
import { eq } from 'drizzle-orm';

describe('createCredit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a credit with valid user and creditor', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create prerequisite creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Test Creditor',
        contact_info: '123-456-7890'
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    const testInput: CreateCreditInput = {
      user_id: userId,
      creditor_id: creditorId,
      amount: 1500.75,
      due_date: new Date('2024-02-15'),
      notes: 'Personal loan repayment'
    };

    const result = await createCredit(testInput);

    // Basic field validation
    expect(result.user_id).toEqual(userId);
    expect(result.creditor_id).toEqual(creditorId);
    expect(result.amount).toEqual(1500.75);
    expect(typeof result.amount).toBe('number');
    expect(result.due_date).toEqual(new Date('2024-02-15'));
    expect(result.notes).toEqual('Personal loan repayment');
    expect(result.is_paid).toBe(false); // Should default to false
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a credit with null notes', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test2@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User 2'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create prerequisite creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Bank Creditor',
        contact_info: null
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    const testInput: CreateCreditInput = {
      user_id: userId,
      creditor_id: creditorId,
      amount: 500.00,
      due_date: new Date('2024-03-01'),
      notes: null
    };

    const result = await createCredit(testInput);

    expect(result.notes).toBeNull();
    expect(result.amount).toEqual(500.00);
    expect(result.is_paid).toBe(false);
  });

  it('should save credit to database correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test3@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User 3'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create prerequisite creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Credit Card Company',
        contact_info: 'support@creditcard.com'
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    const testInput: CreateCreditInput = {
      user_id: userId,
      creditor_id: creditorId,
      amount: 2500.50,
      due_date: new Date('2024-04-30'),
      notes: 'Monthly credit card payment'
    };

    const result = await createCredit(testInput);

    // Query database to verify credit was saved
    const credits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, result.id))
      .execute();

    expect(credits).toHaveLength(1);
    expect(credits[0].user_id).toEqual(userId);
    expect(credits[0].creditor_id).toEqual(creditorId);
    expect(parseFloat(credits[0].amount)).toEqual(2500.50);
    expect(credits[0].due_date).toEqual(new Date('2024-04-30'));
    expect(credits[0].notes).toEqual('Monthly credit card payment');
    expect(credits[0].is_paid).toBe(false);
    expect(credits[0].created_at).toBeInstanceOf(Date);
    expect(credits[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error if user does not exist', async () => {
    const testInput: CreateCreditInput = {
      user_id: 999, // Non-existent user
      creditor_id: 1,
      amount: 100.00,
      due_date: new Date('2024-01-15'),
      notes: null
    };

    await expect(createCredit(testInput)).rejects.toThrow(/user with id 999 does not exist/i);
  });

  it('should throw error if creditor does not exist', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test4@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User 4'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const testInput: CreateCreditInput = {
      user_id: userId,
      creditor_id: 999, // Non-existent creditor
      amount: 100.00,
      due_date: new Date('2024-01-15'),
      notes: null
    };

    await expect(createCredit(testInput)).rejects.toThrow(/creditor with id 999 does not exist/i);
  });

  it('should throw error if creditor does not belong to user', async () => {
    // Create two users
    const userResult1 = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashed_password',
        full_name: 'User 1'
      })
      .returning()
      .execute();

    const userResult2 = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashed_password',
        full_name: 'User 2'
      })
      .returning()
      .execute();

    const userId1 = userResult1[0].id;
    const userId2 = userResult2[0].id;

    // Create creditor for user1
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId1, // Belongs to user1
        name: 'User1 Creditor',
        contact_info: 'contact@creditor.com'
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    // Try to create credit for user2 with user1's creditor
    const testInput: CreateCreditInput = {
      user_id: userId2, // Different user
      creditor_id: creditorId, // Belongs to user1
      amount: 100.00,
      due_date: new Date('2024-01-15'),
      notes: null
    };

    await expect(createCredit(testInput)).rejects.toThrow(/creditor with id .* does not belong to user/i);
  });

  it('should handle decimal amounts correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'decimal@example.com',
        password_hash: 'hashed_password',
        full_name: 'Decimal User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create prerequisite creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Decimal Creditor',
        contact_info: null
      })
      .returning()
      .execute();

    const creditorId = creditorResult[0].id;

    const testInput: CreateCreditInput = {
      user_id: userId,
      creditor_id: creditorId,
      amount: 99.99,
      due_date: new Date('2024-12-31'),
      notes: 'Decimal test'
    };

    const result = await createCredit(testInput);

    expect(result.amount).toEqual(99.99);
    expect(typeof result.amount).toBe('number');

    // Verify in database
    const credits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, result.id))
      .execute();

    expect(parseFloat(credits[0].amount)).toEqual(99.99);
  });
});