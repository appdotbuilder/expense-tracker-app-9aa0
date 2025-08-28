import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { creditsTable, creditorsTable, usersTable } from '../db/schema';
import { type UpdateCreditInput } from '../schema';
import { updateCredit } from '../handlers/update_credit';
import { eq } from 'drizzle-orm';

describe('updateCredit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update a credit record', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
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
        contact_info: 'test@creditor.com'
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '100.00',
        due_date: new Date('2024-12-31'),
        notes: 'Original notes',
        is_paid: false
      })
      .returning()
      .execute();
    const creditId = creditResult[0].id;

    const updateInput: UpdateCreditInput = {
      id: creditId,
      amount: 150.75,
      notes: 'Updated notes',
      is_paid: true
    };

    const result = await updateCredit(updateInput);

    // Verify updated fields
    expect(result.id).toEqual(creditId);
    expect(result.amount).toEqual(150.75);
    expect(result.notes).toEqual('Updated notes');
    expect(result.is_paid).toEqual(true);
    expect(result.updated_at).toBeInstanceOf(Date);
    
    // Verify unchanged fields
    expect(result.user_id).toEqual(userId);
    expect(result.creditor_id).toEqual(creditorId);
    expect(result.due_date).toEqual(creditResult[0].due_date);
  });

  it('should update only provided fields', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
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
        contact_info: 'test@creditor.com'
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '200.50',
        due_date: new Date('2024-11-30'),
        notes: 'Original notes',
        is_paid: false
      })
      .returning()
      .execute();
    const creditId = creditResult[0].id;

    const updateInput: UpdateCreditInput = {
      id: creditId,
      is_paid: true
    };

    const result = await updateCredit(updateInput);

    // Verify only is_paid was updated
    expect(result.id).toEqual(creditId);
    expect(result.is_paid).toEqual(true);
    expect(result.amount).toEqual(200.50); // Should remain unchanged
    expect(result.notes).toEqual('Original notes'); // Should remain unchanged
    expect(result.due_date).toEqual(creditResult[0].due_date); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update creditor_id when provided', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create first creditor
    const creditor1Result = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'First Creditor',
        contact_info: 'first@creditor.com'
      })
      .returning()
      .execute();
    const creditor1Id = creditor1Result[0].id;

    // Create second creditor
    const creditor2Result = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Second Creditor',
        contact_info: 'second@creditor.com'
      })
      .returning()
      .execute();
    const creditor2Id = creditor2Result[0].id;

    // Create test credit with first creditor
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditor1Id,
        amount: '300.00',
        due_date: new Date('2024-10-15'),
        notes: 'Test credit',
        is_paid: false
      })
      .returning()
      .execute();
    const creditId = creditResult[0].id;

    const updateInput: UpdateCreditInput = {
      id: creditId,
      creditor_id: creditor2Id
    };

    const result = await updateCredit(updateInput);

    // Verify creditor_id was updated
    expect(result.id).toEqual(creditId);
    expect(result.creditor_id).toEqual(creditor2Id);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save updated credit to database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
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
        contact_info: 'test@creditor.com'
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '450.25',
        due_date: new Date('2024-09-20'),
        notes: 'Original notes',
        is_paid: false
      })
      .returning()
      .execute();
    const creditId = creditResult[0].id;

    const newDueDate = new Date('2024-10-20');
    const updateInput: UpdateCreditInput = {
      id: creditId,
      amount: 500.75,
      due_date: newDueDate,
      is_paid: true
    };

    const result = await updateCredit(updateInput);

    // Query database directly to verify update was saved
    const savedCredit = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, creditId))
      .execute();

    expect(savedCredit).toHaveLength(1);
    expect(parseFloat(savedCredit[0].amount)).toEqual(500.75);
    expect(savedCredit[0].due_date).toEqual(newDueDate);
    expect(savedCredit[0].is_paid).toEqual(true);
    expect(savedCredit[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent credit', async () => {
    const updateInput: UpdateCreditInput = {
      id: 999999, // Non-existent ID
      amount: 100.00
    };

    expect(() => updateCredit(updateInput)).toThrow(/Credit with id 999999 not found/i);
  });

  it('should handle null notes correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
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
        contact_info: 'test@creditor.com'
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit with notes
    const creditResult = await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '123.45',
        due_date: new Date('2024-08-15'),
        notes: 'Some notes',
        is_paid: false
      })
      .returning()
      .execute();
    const creditId = creditResult[0].id;

    const updateInput: UpdateCreditInput = {
      id: creditId,
      notes: null
    };

    const result = await updateCredit(updateInput);

    expect(result.notes).toBeNull();
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify in database
    const savedCredit = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, creditId))
      .execute();

    expect(savedCredit[0].notes).toBeNull();
  });
});