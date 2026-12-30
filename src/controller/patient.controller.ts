
import { Request, Response } from "express";
import pool from "../config/db.js";
import { RowDataPacket } from "mysql2";
import { AuthRequest } from "../middleware/auth.middleware.js";

// Patient views their own profile
export const getMyProfile = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = (req as AuthRequest).user!.id;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         u.id,
         u.name,
         u.email,
         p.dob,
         p.blood_group,
         p.allergies
       FROM users u
       JOIN patient_profiles p ON p.user_id = u.id
       WHERE u.id = ? AND u.role = 'PATIENT'`,
      [userId]
    );

    if (!rows[0]) {
      return res.status(404).json({
        message: "Patient profile not found"
      });
    }

    return res.json({ profile: rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Unable to fetch profile"
    });
  }
};

// Patient updates their own profile
export const updateMyProfile = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = (req as AuthRequest).user!.id;
    const { dob, blood_group, allergies } = req.body;

    const updates: string[] = [];
    const values: (string | null)[] = [];

    if (Object.hasOwn(req.body, "dob")) {
      updates.push("dob = ?");
      values.push(dob || null);
    }

    if (Object.hasOwn(req.body, "blood_group")) {
      updates.push("blood_group = ?");
      values.push(blood_group || null);
    }

    if (Object.hasOwn(req.body, "allergies")) {
      updates.push("allergies = ?");
      values.push(allergies || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        message: "Provide at least one field to update"
      });
    }

    await pool.execute(
      `UPDATE patient_profiles
       SET ${updates.join(", ")}
       WHERE user_id = ?`,
      [...values, userId]
    );

    return res.json({
      message: "Patient profile updated successfully"
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Unable to update profile"
    });
  }
};

// Doctor views a patient only with an authorized appointment
export const getPatientForDoctor = async (
  req: Request,
  res: Response
) => {
  try {
    const doctorId = (req as AuthRequest).user!.id;
    const patientId = Number(req.params.patientId);

    if (!Number.isSafeInteger(patientId) || patientId <= 0) {
      return res.status(400).json({
        message: "Invalid patient ID"
      });
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         u.id,
         u.name,
         u.email,
         p.dob,
         p.blood_group,
         p.allergies
       FROM appointments a
       JOIN users u ON u.id = a.patient_id
       JOIN patient_profiles p ON p.user_id = u.id
       WHERE a.doctor_id = ?
         AND a.patient_id = ?
         AND a.status IN ('ACCEPTED', 'COMPLETED')
         AND u.role = 'PATIENT'
       LIMIT 1`,
      [doctorId, patientId]
    );

    if (!rows[0]) {
      return res.status(403).json({
        message: "No authorized appointment found for this patient"
      });
    }

    return res.json({ profile: rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Unable to fetch patient profile"
    });
  }
};
