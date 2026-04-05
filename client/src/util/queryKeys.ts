export const qk = {
  outfitFeed: (page: number, perPage: number) =>
    ["outfit_feed", page, perPage] as const,
  outfitFeedInfinite: (perPage: number) =>
    ["outfit_feed_infinite", perPage] as const,
  outfitById: (id: string) => ["outfit", id] as const,
  likes: (outfitId: string) => ["likes", outfitId] as const,
  comments: (outfitId: string) => ["comments", outfitId] as const,
  friends: (username?: string) => ["friends", username] as const,
  friendAlerts: () => ["friend-alerts"] as const,
  messageConversations: () => ["messages", "conversations"] as const,
};
