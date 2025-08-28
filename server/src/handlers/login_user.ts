import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginUserInput, type User } from '../schema';
import { eq } from 'drizzle-orm';
import { createHash } from 'crypto';

export const loginUser = async (input: LoginUserInput): Promise<User> => {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // Simple hash comparison - in production, use proper password hashing like bcrypt
    const passwordHash = createHash('sha256').update(input.password).digest('hex');
    
    if (passwordHash !== user.password_hash) {
      throw new Error('Invalid email or password');
    }

    // Return user data (password_hash is included in schema but shouldn't be exposed in real apps)
    return {
      id: user.id,
      email: user.email,
      password_hash: user.password_hash,
      full_name: user.full_name,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
};