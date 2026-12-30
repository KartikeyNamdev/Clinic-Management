import { Router } from "express";
import { createDoctorNote, getDoctorNote } from "../controller/note.controller";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/:appointmentId", authenticate, createDoctorNote);
router.get("/:appointmentId", authenticate, getDoctorNote);

export default router;
