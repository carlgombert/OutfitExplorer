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

describe("Outfits Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /outfits", () => {
    it("should create a new outfit and its items", async () => {
      const outfitData = { name: "Summer Look", items: ["item-1", "item-2"] };
      vi.mocked(getUserId).mockReturnValue("user-123");
      
      // Mock outfit insertion
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ id: "outfit-1", name: "Summer Look", created_at: new Date() }],
      } as any);
      
      // Mock outfit_items insertion
      vi.mocked(pool.query).mockResolvedValueOnce({ rowCount: 2 } as any);

      const response = await request(app)
        .post("/api/outfits")
        .set("Authorization", "Bearer mock-token")
        .send(outfitData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("id", "outfit-1");
      expect(pool.query).toHaveBeenCalledTimes(2);
    });

    it("should return 400 if name is missing", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");

      const response = await request(app)
        .post("/api/outfits")
        .send({ items: [] });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /outfits", () => {
    it("should return a list of outfits with nested items", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      
      vi.mocked(pool.query)
        .mockResolvedValueOnce({ rows: [{ count: "10" }] } as any) // count query
        .mockResolvedValueOnce({
          rows: [
            {
              id: "outfit-1",
              name: "Summer Look",
              items: [{ id: "item-1", name: "Shirt" }],
            },
          ],
        } as any);

      const response = await request(app)
        .get("/api/outfits")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].items).toHaveLength(1);
    });
  });

  describe("GET /outfits/:id", () => {
    it("should return a single outfit", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: "outfit-1", name: "Summer Look", items: [] }],
      } as any);

      const response = await request(app)
        .get("/api/outfits/outfit-1")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("name", "Summer Look");
    });

    it("should return 404 if outfit not found", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValueOnce({ rowCount: 0, rows: [] } as any);

      const response = await request(app)
        .get("/api/outfits/non-existent")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /outfits/:id", () => {
    it("should delete an outfit and its items", async () => {
      vi.mocked(getUserId).mockReturnValue("user-123");
      vi.mocked(pool.query).mockResolvedValue({ rowCount: 1 } as any);

      const response = await request(app)
        .delete("/api/outfits/outfit-1")
        .set("Authorization", "Bearer mock-token");

      expect(response.status).toBe(204);
      expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM outfit_items"), ["outfit-1"]);
      expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM outfits"), ["outfit-1", "user-123"]);
    });
  });
});
