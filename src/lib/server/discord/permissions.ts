import { isStaffRole } from '$lib/enums';
import { findLinkedUserByDiscordId, type LinkedUser } from './link';

/**
 * Resolves a Discord user to a linked staff website account.
 * @param discordId - Discord snowflake.
 * @returns The linked staff user, or null when unlinked or not staff.
 */
export async function requireDiscordStaff(discordId: string): Promise<LinkedUser | null> {
	const user = await findLinkedUserByDiscordId(discordId);
	if (!user || !isStaffRole(user.role)) return null;
	return user;
}
