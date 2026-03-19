import { describe, it, expect, vi, beforeEach } from "vitest";
import getUserId from "../util/userid";
import jwt from "jsonwebtoken";
import { Request } from "express";

vi.mock("jsonwebtoken");

describe("getUserId", () => {
  const mockSecret = "test-secret";
  
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.JWT_SECRET = mockSecret;
  });

  it("should return null if no authorization header is present", () => {
    const mockReq = {
      headers: {},
    } as unknown as Request;

    const result = getUserId(mockReq);
    expect(result).toBeNull();
  });

  it("should return null if authorization header does not start with Bearer", () => {
    const mockReq = {
      headers: {
        authorization: "Token abc",
      },
    } as unknown as Request;

    const result = getUserId(mockReq);
    expect(result).toBeNull();
  });

  it("should return user id if token is valid", () => {
    const mockUserId = "user-123";
    const mockToken = "valid-token";
    const mockReq = {
      headers: {
        authorization: `Bearer ${mockToken}`,
      },
    } as unknown as Request;

    vi.mocked(jwt.verify).mockReturnValue({ id: mockUserId } as any);

    const result = getUserId(mockReq);
    expect(result).toBe(mockUserId);
    expect(jwt.verify).toHaveBeenCalledWith(mockToken, mockSecret);
  });

  it("should return null if token verification fails", () => {
    const mockReq = {
      headers: {
        authorization: "Bearer invalid-token",
      },
    } as unknown as Request;

    vi.mocked(jwt.verify).mockImplementation(() => {
      throw new Error("Invalid token");
    });

    const result = getUserId(mockReq);
    expect(result).toBeNull();
  });
});
