import express from "express";
import cors from "cors";
import pool from "./config/db.js";
import authRoutes from "./routes/auth.routes.js";
import { authenticate, AuthRequest } from "./middleware/auth.middleware.js";
import doctorRoutes from "./routes/doctor.routes.js";
import patientRoutes from "./routes/patient.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import noteRoutes from "./routes/note.routes.js";
import reportRoutes from "./routes/report.routes.js";
import swaggerUi from "swagger-ui-express";
import fs from "fs";
import YAML from "yaml";

const swaggerDocument = YAML.parse(fs.readFileSync("swagger.yaml", "utf8"));

const app = express();

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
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
app.use("/api/reports", reportRoutes);

app.get("/api/me", authenticate, (req: AuthRequest, res) => {
  res.json({
    message: "Authenticated successfully",
    user: req.user,
  });
});

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Clinic API running on port ${PORT}`);
});
