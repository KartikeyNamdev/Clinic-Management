import { Request, Response } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/db.js";
import { AuthRequest } from "../middleware/auth.middleware.js";

// PATIENT: Request an appointment
export const createAppointment = async (req: AuthRequest, res: Response) => {
  try {
    const { doctor_id, appointment_date, reason } = req.body;

    if (!doctor_id || !appointment_date || !reason?.trim()) {
      return res.status(400).json({
        message: "doctor_id, appointment_date and reason are required",
      });
    }

    const doctorId = Number(doctor_id);
    const date = new Date(appointment_date);

    if (
      !Number.isInteger(doctorId) ||
      doctorId <= 0 ||
      Number.isNaN(date.getTime()) ||
      date <= new Date()
    ) {
      return res.status(400).json({
        message: "Provide a valid doctor ID and future appointment date",
      });
    }

    const [doctors] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role = 'DOCTOR'",
      [doctorId],
    );

    if (doctors.length === 0) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO appointments
       (patient_id, doctor_id, appointment_date, reason)
       VALUES (?, ?, ?, ?)`,
      [req.user!.id, doctorId, date, reason.trim()],
    );

    return res.status(201).json({
      message: "Appointment requested successfully",
      appointment_id: result.insertId,
      status: "REQUESTED",
    });
  } catch (error) {
    console.error("Create appointment error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// PATIENT / DOCTOR: List own appointments
export const getMyAppointments = async (req: AuthRequest, res: Response) => {
  try {
    const column = req.user!.role === "PATIENT" ? "patient_id" : "doctor_id";

    const [appointments] = await pool.execute<RowDataPacket[]>(
      `SELECT
         a.id,
         a.patient_id,
         a.doctor_id,
         a.appointment_date,
         a.reason,
         a.status,
         a.created_at,
         p.name AS patient_name,
         d.name AS doctor_name
       FROM appointments a
       JOIN users p ON p.id = a.patient_id
       JOIN users d ON d.id = a.doctor_id
       WHERE a.${column} = ?
       ORDER BY a.appointment_date DESC`,
      [req.user!.id],
    );

    return res.json({ appointments });
  } catch (error) {
    console.error("Get appointments error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// DOCTOR: Accept, reject or complete an appointment
export const updateAppointmentStatus = async (
  req: AuthRequest,
  res: Response,
) => {
  const connection = await pool.getConnection();

  try {
    const appointmentId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ message: "Invalid appointment ID" });
    }

    if (!["ACCEPTED", "REJECTED", "COMPLETED"].includes(status)) {
      return res.status(400).json({ message: "Invalid appointment status" });
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id, status
       FROM appointments
       WHERE id = ? AND doctor_id = ?
       FOR UPDATE`,
      [appointmentId, req.user!.id],
    );

    if (rows.length === 0 || rows[0] === undefined) {
      await connection.rollback();
      return res.status(404).json({ message: "Appointment not found" });
    }

    const currentStatus = rows[0].status;

    const validTransition =
      (currentStatus === "REQUESTED" &&
        ["ACCEPTED", "REJECTED"].includes(status)) ||
      (currentStatus === "ACCEPTED" && status === "COMPLETED");

    if (!validTransition) {
      await connection.rollback();
      return res.status(400).json({
        message: `Cannot change appointment from ${currentStatus} to ${status}`,
      });
    }

    if (status === "COMPLETED") {
      const [notes] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM doctor_notes WHERE appointment_id = ?",
        [appointmentId],
      );

      if (notes.length === 0) {
        await connection.rollback();
        return res.status(400).json({
          message: "Add a doctor note before completing the appointment",
        });
      }
    }

    await connection.execute(
      "UPDATE appointments SET status = ? WHERE id = ?",
      [status, appointmentId],
    );

    await connection.commit();

    return res.json({
      message: `Appointment ${status.toLowerCase()} successfully`,
      appointment_id: appointmentId,
      status,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Update appointment error:", error);
    return res.status(500).json({ message: "Internal server error" });
  } finally {
    connection.release();
  }
};
