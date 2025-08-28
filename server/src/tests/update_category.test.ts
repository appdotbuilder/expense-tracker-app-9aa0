import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable } from '../db/schema';
import { type UpdateCategoryInput } from '../schema';
import { updateCategory } from '../handlers/update_category';
import { eq } from 'drizzle-orm';

describe('updateCategory', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testCategoryId: number;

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

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: testUserId,
        name: 'Original Category',
        type: 'expense'
      })
      .returning()
      .execute();
    
    testCategoryId = categoryResult[0].id;
  });

  it('should update category name', async () => {
    const input: UpdateCategoryInput = {
      id: testCategoryId,
      name: 'Updated Category Name'
    };

    const result = await updateCategory(input);

    expect(result.id).toEqual(testCategoryId);
    expect(result.name).toEqual('Updated Category Name');
    expect(result.type).toEqual('expense'); // Should remain unchanged
    expect(result.user_id).toEqual(testUserId);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should update category type', async () => {
    const input: UpdateCategoryInput = {
      id: testCategoryId,
      type: 'income'
    };

    const result = await updateCategory(input);

    expect(result.id).toEqual(testCategoryId);
    expect(result.name).toEqual('Original Category'); // Should remain unchanged
    expect(result.type).toEqual('income');
    expect(result.user_id).toEqual(testUserId);
  });

  it('should update both name and type', async () => {
    const input: UpdateCategoryInput = {
      id: testCategoryId,
      name: 'Salary',
      type: 'income'
    };

    const result = await updateCategory(input);

    expect(result.id).toEqual(testCategoryId);
    expect(result.name).toEqual('Salary');
    expect(result.type).toEqual('income');
    expect(result.user_id).toEqual(testUserId);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save updated category to database', async () => {
    const input: UpdateCategoryInput = {
      id: testCategoryId,
      name: 'Updated Category',
      type: 'income'
    };

    await updateCategory(input);

    // Verify in database
    const categories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, testCategoryId))
      .execute();

    expect(categories).toHaveLength(1);
    expect(categories[0].name).toEqual('Updated Category');
    expect(categories[0].type).toEqual('income');
    expect(categories[0].user_id).toEqual(testUserId);
  });

  it('should return existing category when no fields provided', async () => {
    const input: UpdateCategoryInput = {
      id: testCategoryId
    };

    const result = await updateCategory(input);

    expect(result.id).toEqual(testCategoryId);
    expect(result.name).toEqual('Original Category');
    expect(result.type).toEqual('expense');
    expect(result.user_id).toEqual(testUserId);
  });

  it('should throw error when category does not exist', async () => {
    const input: UpdateCategoryInput = {
      id: 99999,
      name: 'Non-existent Category'
    };

    expect(updateCategory(input)).rejects.toThrow(/Category with id 99999 not found/i);
  });

  it('should handle partial updates correctly', async () => {
    // Update only name
    const nameInput: UpdateCategoryInput = {
      id: testCategoryId,
      name: 'Just Name Update'
    };

    const nameResult = await updateCategory(nameInput);
    expect(nameResult.name).toEqual('Just Name Update');
    expect(nameResult.type).toEqual('expense'); // Original value

    // Update only type
    const typeInput: UpdateCategoryInput = {
      id: testCategoryId,
      type: 'income'
    };

    const typeResult = await updateCategory(typeInput);
    expect(typeResult.name).toEqual('Just Name Update'); // Previous update
    expect(typeResult.type).toEqual('income');
  });

  it('should verify database consistency after multiple updates', async () => {
    // First update
    await updateCategory({
      id: testCategoryId,
      name: 'First Update'
    });

    // Second update
    await updateCategory({
      id: testCategoryId,
      type: 'income'
    });

    // Third update
    const finalResult = await updateCategory({
      id: testCategoryId,
      name: 'Final Name'
    });

    // Check final state
    expect(finalResult.name).toEqual('Final Name');
    expect(finalResult.type).toEqual('income');

    // Verify in database
    const dbCategory = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, testCategoryId))
      .execute();

    expect(dbCategory[0].name).toEqual('Final Name');
    expect(dbCategory[0].type).toEqual('income');
  });
});