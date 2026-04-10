export const qk = {
  outfitFeed: (page: number, perPage: number) =>
    ["outfit_feed", page, perPage] as const,
  outfitFeedInfinite: (perPage: number) =>
    ["outfit_feed_infinite", perPage] as const,
  outfitById: (id: string) => ["outfit", id] as const,
  outfitPost: (id: string) => ["outfit_post", id] as const,
  likes: (outfitId: string) => ["likes", outfitId] as const,
  comments: (outfitId: string) => ["comments", outfitId] as const,
  commentReplies: (commentId: string) =>
    ["comment_replies", commentId] as const,
  comment: (commentId: string) => ["comment", commentId] as const,
  friends: (username?: string) => ["friends", username] as const,
  friendAlerts: () => ["friend-alerts"] as const,
  messageConversations: () => ["messages", "conversations"] as const,
  notifications: (page: number) => ["notifications", page] as const,
  notificationsUnread: () => ["notifications_unread"] as const,
  myStores: () => ["stores", "mine"] as const,
  mapStores: () => ["stores", "map"] as const,
};
