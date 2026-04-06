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
vi.mock("../util/userid");

describe("Items Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /items", () => {
    it("should create a new item and return 201", async () => {
      const itemData = { name: "Red Shirt", category: "Tops", image: "base64-data" };
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ id: "item-1" }],
      } as any);
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ id: "item-1", ...itemData, image_data: "base64-data", user_id: "user-123", created_at: new Date() }],
      } as any);

      const response = await request(app)
        .post("/api/items")
        .set("Authorization", "Bearer mock-token")
        .send(itemData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("name", "Red Shirt");
    });

    it("should return 401 if unauthorized", async () => {
      vi.mocked(getUserId).mockReturnValue(null);

      const response = await request(app)
        .post("/api/items")
        .send({ name: "Shirt" });

      expect(response.status).toBe(401);
    });

    it("should return 400 if fields are missing", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");

      const response = await request(app)
        .post("/api/items")
        .send({ name: "Shirt" });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /items", () => {
    it("should return items with pagination info", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query)
        .mockResolvedValueOnce({ rows: [{ count: "25" }] } as any)
        .mockResolvedValueOnce({ rows: [{ id: "1", name: "Shirt" }, { id: "2", name: "Pants" }] } as any);

      const response = await request(app)
        .get("/api/items")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("totalItems", 25);
      expect(response.body.data).toHaveLength(2);
    });

    it("should apply filters correctly", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query)
        .mockResolvedValueOnce({ rows: [{ count: "5" }] } as any)
        .mockResolvedValueOnce({ rows: [{ id: "1", name: "Blue Top" }] } as any);

      const response = await request(app)
        .get("/api/items?category=Tops&search=Blue")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("AND category = $2 AND name ILIKE $3"),
        expect.arrayContaining(["user-123", "Tops", "%Blue%"])
      );
    });
  });

  describe("GET /items/:id", () => {
    it("should return a single item", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: "item-123", name: "Cool Shirt", user_id: "user-123", is_friend: false }],
      } as any);

      const response = await request(app)
        .get("/api/items/item-123")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("name", "Cool Shirt");
    });

    it("should return a friend's item", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: "item-456", name: "Friend Shirt", user_id: "user-456", is_friend: true }],
      } as any);

      const response = await request(app)
        .get("/api/items/item-456")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("name", "Friend Shirt");
    });

    it("should return 403 if item belongs to a non-friend", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: "item-789", name: "Stranger Shirt", user_id: "user-789", is_friend: false }],
      } as any);

      const response = await request(app)
        .get("/api/items/item-789")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(403);
    });

    it("should return 404 if item not found", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({ rowCount: 0, rows: [] } as any);

      const response = await request(app)
        .get("/api/items/unknown")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /items/:id", () => {
    it("should delete an item and return 204", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({ rowCount: 1 } as any);

      const response = await request(app)
        .delete("/api/items/item-1")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(204);
      expect(pool.query).toHaveBeenCalledWith(
        "DELETE FROM clothing_items WHERE id = $1 AND user_id = $2",
        ["item-1", "user-123"],
      );
    });
  });
});
