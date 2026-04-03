import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../index";
import pool from "../db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

vi.mock("../db", () => ({
  default: {
    query: vi.fn(),
  },
}));
vi.mock("bcrypt");
vi.mock("jsonwebtoken");

describe("Users Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /users/create", () => {
    it("should create a new user and return a token", async () => {
      const userData = { username: "testuser", email: "test@example.com", password: "password123" };

      // Mock existing email check
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [] } as any);
      // Mock existing username check
      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [] } as any);
      // Mock hash
      vi.mocked(bcrypt.hash).mockResolvedValue("hashedpassword" as never);
      // Mock insert
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [
          { id: "1", username: "testuser", email: "test@example.com", created_at: new Date() },
        ],
      } as any);
      // Mock JWT sign
      vi.mocked(jwt.sign).mockReturnValue("mocktoken" as any);

      const response = await request(app).post("/api/users/create").send(userData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("token", "mocktoken");
      expect(response.body).toHaveProperty("username", "testuser");
    });

    it("should return 400 if fields are missing", async () => {
      const response = await request(app).post("/api/users/create").send({ username: "testuser" });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("error", "Username, Email and password are required");
    });

    it("should return 409 if user already exists", async () => {
      const userData = { username: "testuser", email: "test@example.com", password: "password123" };

      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: "1" }] } as any);

      const response = await request(app).post("/api/users/create").send(userData);

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty("error", "A user with this email already exists");
    });
  });

  describe("POST /users/login", () => {
    it("should login successfully and return a token", async () => {
      const loginData = { email: "test@example.com", password: "password123" };

      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: "1" }] } as any);
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [
          {
            id: "1",
            username: "testuser",
            email: "test@example.com",
            password_hash: "hashedpassword",
          },
        ],
      } as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(jwt.sign).mockReturnValue("mocktoken" as any);

      const response = await request(app).post("/api/users/login").send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("token", "mocktoken");
    });

    it("should login successfully with a username", async () => {
      const loginData = { username: "testuser", password: "password123" };

      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: "1" }] } as any);
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [
          {
            id: "1",
            username: "testuser",
            email: "test@example.com",
            password_hash: "hashedpassword",
          },
        ],
      } as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(jwt.sign).mockReturnValue("mocktoken" as any);

      const response = await request(app).post("/api/users/login").send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("token", "mocktoken");
    });

    it("should return 400 for incorrect password", async () => {
      const loginData = { email: "test@example.com", password: "wrongpassword" };

      vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ id: "1" }] } as any);
      vi.mocked(pool.query).mockResolvedValueOnce({
        rows: [{ id: "1", password_hash: "hashedpassword" }],
      } as any);
      vi.mocked(bcrypt.compare).mockResolvedValue(false as never);

      const response = await request(app).post("/api/users/login").send(loginData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("error", "Incorrect password");
    });
  });
});
