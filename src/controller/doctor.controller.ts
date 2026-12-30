import { Request, Response } from "express";
import pool from "../config/db.js";
import { RowDataPacket } from "mysql2";

export const searchDoctors = async (req: Request, res: Response) => {
  try {
    const specialization = req.query.specialization;

    if (specialization !== undefined && typeof specialization !== "string") {
      return res.status(400).json({
        message: "Invalid specialization",
      });
    }

    const [doctors] = await pool.execute<RowDataPacket[]>(
      `SELECT
         u.id,
         u.name,
         u.email,
         dp.specialization
       FROM users u
       JOIN doctor_profiles dp ON dp.user_id = u.id
       WHERE u.role = 'DOCTOR'
       AND (? = '' OR dp.specialization LIKE ?)
       ORDER BY u.name`,
      [specialization ?? "", `%${specialization ?? ""}%`],
    );

    return res.json({
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    console.error("Doctor search error:", error);
    return res.status(500).json({
      message: "Unable to search doctors",
    });
  }
};
