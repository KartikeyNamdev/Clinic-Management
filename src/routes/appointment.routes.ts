import { Router } from "express";
import {
  createAppointment,
  getMyAppointments,
  updateAppointmentStatus,
} from "../controller/appointment.controller";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/", authenticate, createAppointment);
router.get("/", authenticate, getMyAppointments);
router.patch("/:id/status", authenticate, updateAppointmentStatus);

export default router;
