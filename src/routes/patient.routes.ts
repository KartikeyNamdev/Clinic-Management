import { Router } from "express";
import {
  getMyProfile,
  updateMyProfile,
  getPatientForDoctor,
} from "../controller/patient.controller";

import { authenticate } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

const router = Router();

router.get("/me", authenticate, authorize("PATIENT"), getMyProfile);

router.put("/me", authenticate, authorize("PATIENT"), updateMyProfile);

router.get(
  "/:patientId",
  authenticate,
  authorize("DOCTOR"),
  getPatientForDoctor,
);

export default router;
