import { Router } from "express";
import {
  uploadReport,
  getMyReports,
  downloadReport,
  deleteReport,
} from "../controller/report.controller";

import upload from "../middleware/upload.middleware.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize("PATIENT"),
  upload.single("report"),
  uploadReport,
);

router.get("/", authenticate, authorize("PATIENT"), getMyReports);

router.get("/:id/download", authenticate, authorize("PATIENT"), downloadReport);

router.delete("/:id", authenticate, authorize("PATIENT"), deleteReport);

export default router;
