import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware.js";

export const authorize = (role: "PATIENT" | "DOCTOR") => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({
        message: "Access forbidden",
      });
    }

    next();
  };
};
