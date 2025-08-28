import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput } from '../schema';
import { registerUser } from '../handlers/register_user';
import { eq } from 'drizzle-orm';

// Test input data
const testInput: RegisterUserInput = {
  email: 'test@example.com',
  password: 'password123',
  full_name: 'Test User'
};

const secondTestInput: RegisterUserInput = {
  email: 'second@example.com',
  password: 'mypassword456',
  full_name: 'Second Test User'
};

describe('registerUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should register a new user successfully', async () => {
    const result = await registerUser(testInput);

    // Basic field validation
    expect(result.email).toEqual('test@example.com');
    expect(result.full_name).toEqual('Test User');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.id).toBeGreaterThan(0);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.password_hash).toBeDefined();
    expect(result.password_hash.length).toBeGreaterThan(0);
  });

  it('should hash the password properly', async () => {
    const result = await registerUser(testInput);

    // Password should be hashed, not plain text
    expect(result.password_hash).not.toEqual(testInput.password);
    expect(result.password_hash.length).toBeGreaterThan(testInput.password.length);
    
    // Verify the hashed password can be verified with Bun's password verification
    const isValidPassword = await Bun.password.verify(testInput.password, result.password_hash);
    expect(isValidPassword).toBe(true);

    // Verify incorrect password fails verification
    const isInvalidPassword = await Bun.password.verify('wrongpassword', result.password_hash);
    expect(isInvalidPassword).toBe(false);
  });

  it('should save user to database correctly', async () => {
    const result = await registerUser(testInput);

    // Query database to verify user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].full_name).toEqual('Test User');
    expect(users[0].password_hash).toEqual(result.password_hash);
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should generate unique user IDs', async () => {
    const firstUser = await registerUser(testInput);
    const secondUser = await registerUser(secondTestInput);

    expect(firstUser.id).not.toEqual(secondUser.id);
    expect(firstUser.id).toBeGreaterThan(0);
    expect(secondUser.id).toBeGreaterThan(0);
    expect(secondUser.id).toBeGreaterThan(firstUser.id);
  });

  it('should reject duplicate email addresses', async () => {
    // Register first user successfully
    await registerUser(testInput);

    // Attempt to register another user with same email should fail
    const duplicateInput: RegisterUserInput = {
      email: 'test@example.com', // Same email
      password: 'differentpassword',
      full_name: 'Different User'
    };

    await expect(registerUser(duplicateInput)).rejects.toThrow(/already exists/i);
  });

  it('should handle email case sensitivity correctly', async () => {
    // Register user with lowercase email
    await registerUser(testInput);

    // Attempt to register with uppercase version of same email
    const uppercaseEmailInput: RegisterUserInput = {
      email: 'TEST@EXAMPLE.COM',
      password: 'password456',
      full_name: 'Uppercase Email User'
    };

    // This should succeed since email comparison should be case-sensitive as per database
    const result = await registerUser(uppercaseEmailInput);
    expect(result.email).toEqual('TEST@EXAMPLE.COM');
  });

  it('should set timestamps correctly', async () => {
    const beforeRegistration = new Date();
    const result = await registerUser(testInput);
    const afterRegistration = new Date();

    expect(result.created_at.getTime()).toBeGreaterThanOrEqual(beforeRegistration.getTime());
    expect(result.created_at.getTime()).toBeLessThanOrEqual(afterRegistration.getTime());
    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeRegistration.getTime());
    expect(result.updated_at.getTime()).toBeLessThanOrEqual(afterRegistration.getTime());
  });

  it('should handle special characters in user data', async () => {
    const specialInput: RegisterUserInput = {
      email: 'user+test@example-domain.co.uk',
      password: 'P@ssw0rd!@#$%',
      full_name: 'José María O\'Connor-Smith'
    };

    const result = await registerUser(specialInput);

    expect(result.email).toEqual(specialInput.email);
    expect(result.full_name).toEqual(specialInput.full_name);
    
    // Verify password hashing works with special characters
    const isValidPassword = await Bun.password.verify(specialInput.password, result.password_hash);
    expect(isValidPassword).toBe(true);
  });
});