import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      if (
        (email && current.email !== email) ||
        (displayName && !current.displayName) ||
        (photoUrl && !current.photoUrl)
      ) {
        const updated = await db
          .update(users)
          .set({
            email: email || current.email,
            displayName: current.displayName || displayName || null,
            photoUrl: current.photoUrl || photoUrl || null,
            updatedAt: new Date(),
          })
          .where(eq(users.uid, uid))
          .returning();
        return updated[0];
      }
      return current;
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
        photoUrl: photoUrl || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('Unable to load user profile right now.', { cause: error });
  }
}

export async function updateUserPreferences(
  userId: number,
  updates: {
    displayName?: string;
    headline?: string;
    location?: string;
    experienceLevel?: string;
    workModePreference?: string;
    expectedSalaryMin?: number | null;
    preferredRoles?: string[];
  }
) {
  try {
    const result = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to update user preferences:', error);
    throw new Error('Unable to save profile preferences.', { cause: error });
  }
}
