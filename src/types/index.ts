export type CardType = "OPEN" | "CLOSED" | "DIRECT" | "CIRCLE";

export interface ZoopUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  bio: string | null;
  verified: boolean;
}

export interface ZoopData {
  id: string;
  content: string;
  /** Storage object keys, e.g. "image/<userId>/2026/12/<uuid>.webp". */
  media: string[];
  /** Delivery URLs derived from `media` on the server (imgproxy / origin). */
  mediaUrls?: string[];
  author: ZoopUser;
  cardType: CardType;
  cardCount: number;
  likeCount: number;
  rezoopCount: number;
  viewCount: number;
  isRezoop: boolean;
  archived?: boolean;
  original?: ZoopData | null;
  createdAt: string;
  liked?: boolean;
  bookmarked?: boolean;
}

export interface CardData {
  id: string;
  content: string;
  media: string[];
  mediaUrls?: string[];
  author: ZoopUser;
  zoopId: string;
  parentId: string | null;
  likeCount: number;
  replies?: CardData[];
  createdAt: string;
}
