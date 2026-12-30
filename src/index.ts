import express from "express";
import cors from "cors";
import pool from "./config/db.js";
import authRoutes from "./routes/auth.routes.js";
import { authenticate, AuthRequest } from "./middleware/auth.middleware.js";
import doctorRoutes from "./routes/doctor.routes.js";
import patientRoutes from "./routes/patient.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import noteRoutes from "./routes/note.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Clinic API is running!");
});

app.get("/db-test", async (req, res) => {
  try {
    const [rows] = await pool.execute("SHOW TABLES");
    res.json({ connected: true, tables: rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Database connection failed" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/notes", noteRoutes);

app.get("/api/me", authenticate, (req: AuthRequest, res) => {
  res.json({
    message: "Authenticated successfully",
    user: req.user,
  });
});

app.listen(3000, () => {
  console.log("Clinic API running on http://localhost:3000");
});
