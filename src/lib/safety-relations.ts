import { prisma } from "@/lib/prisma";

export interface HiddenUserRelations {
  mutedIds: string[];
  blockedByMeIds: string[];
  blockedMeIds: string[];
  /** Union of muted, blocked-by-me, and blocked-me user IDs. */
  allHiddenIds: string[];
}

/**
 * Fetches user IDs that `userId` should not see in feeds, search, or rails.
 * Returns empty arrays for signed-out viewers.
 */
export async function getHiddenUserRelations(
  userId: string | null
): Promise<HiddenUserRelations> {
  if (!userId) {
    return { mutedIds: [], blockedByMeIds: [], blockedMeIds: [], allHiddenIds: [] };
  }

  const [mutes, blocks] = await Promise.all([
    prisma.userMute.findMany({
      where: { muterId: userId },
      select: { mutedId: true },
    }),
    prisma.userBlock.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const mutedIds = mutes.map((m) => m.mutedId);
  const blockedByMeIds: string[] = [];
  const blockedMeIds: string[] = [];

  for (const b of blocks) {
    if (b.blockerId === userId) blockedByMeIds.push(b.blockedId);
    else blockedMeIds.push(b.blockerId);
  }

  const allHiddenIds = Array.from(
    new Set([...mutedIds, ...blockedByMeIds, ...blockedMeIds])
  );

  return { mutedIds, blockedByMeIds, blockedMeIds, allHiddenIds };
}

/**
 * Returns true if either user has blocked the other.
 */
export async function isBlockedBetween(userA: string, userB: string): Promise<boolean> {
  if (userA === userB) return false;
  const block = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  });
  return Boolean(block);
}
