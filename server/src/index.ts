import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";
import pool from "./db";
import usersRouter from "./routes/users";
import itemsRouter from "./routes/items";
import outfitsRouter from "./routes/outfits";

const app = express();
const PORT = process.env.PORT || 3000;

// Allow requests from the Vite dev server (and add your production
// URL here when you deploy)
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "Server is running" });
});

app.use("/users", usersRouter);
app.use("/items", itemsRouter);
app.use("/outfits", outfitsRouter);

app.listen(Number(PORT), async () => {
  try {
    await pool.query("SELECT 1");
    console.log("Connected to PostgreSQL");
  } catch (err) {
    console.error("Failed to connect to PostgreSQL:", err);
  }
  console.log(`Server listening on port ${PORT}`);
});

export default app;
