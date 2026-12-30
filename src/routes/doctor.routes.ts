import { Router } from "express";
import { searchDoctors } from "../controller/doctor.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.get("/", authenticate, searchDoctors);

export default router;
