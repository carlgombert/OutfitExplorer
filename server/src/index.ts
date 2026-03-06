import "dotenv/config";
import express, { Request, Response } from "express";
import pool from "./db";
import usersRouter from "./routes/users";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "Server is running" });
});

app.use("/users", usersRouter);

app.listen(Number(PORT), '0.0.0.0', async () => {
  try {
    await pool.query("SELECT 1");
    console.log("Connected to PostgreSQL");
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err);
  }
  console.log(`Server listening on port ${PORT}`);
});

export default app;
