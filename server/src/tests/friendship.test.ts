import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../index";
import pool from "../db";
import getUserId from "../util/userid";

vi.mock("../db", () => ({
  default: {
    query: vi.fn(),
  },
}));

vi.mock("../util/userid", () => ({
  default: vi.fn(),
}));

describe("Friendship Integration", () => {
  const currentUserId = "user-123";
  const targetUsername = "target-user";
  const targetUserId = "user-456";

  beforeEach(() => {
    vi.clearAllMocks();
    (getUserId as any).mockReturnValue(currentUserId);
  });

  describe("POST /api/friendship/request/:username", () => {
    it("should send a friend request", async () => {
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: targetUserId }] } as any); // Select target user
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ status: "pending" }] } as any); // Insert friendship

      const response = await request(app).post(`/api/friendship/request/${targetUsername}`);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ status: "pending" });
    });
  });

  describe("POST /api/friendship/accept/:username", () => {
    it("should accept a friend request", async () => {
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: targetUserId }] } as any); // Select requester user
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ status: "accepted" }] } as any); // Update friendship

      const response = await request(app).post(`/api/friendship/accept/${targetUsername}`);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ status: "accepted" });
    });
  });

  describe("GET /api/friendship/status/:username", () => {
    it("should return the friendship status", async () => {
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: targetUserId }] } as any); // Select target user
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ requester_id: currentUserId, addressee_id: targetUserId, status: "pending" }],
      } as any);

      const response = await request(app).get(`/api/friendship/status/${targetUsername}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: "pending_sent" });
    });
  });

  describe("GET /api/outfits/friends", () => {
    it("should return a feed of outfits from friends", async () => {
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ count: "1" }] } as any); // Count query
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ id: "outfit-1", name: "Cool Outfit", username: "target-user", items: [] }],
      } as any); // Paginated query

      const response = await request(app).get("/api/outfits/friends");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0]).toHaveProperty("username", "target-user");
    });
  });
});
