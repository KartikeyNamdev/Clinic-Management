import { Response } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/db.js";
import { AuthRequest } from "../middleware/auth.middleware.js";

// DOCTOR: Add a note to an accepted appointment
export const createDoctorNote = async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== "DOCTOR") {
    return res.status(403).json({ message: "Only doctors can add notes" });
  }

  const appointmentId = Number(req.params.appointmentId);
  const { note } = req.body;

  if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
    return res.status(400).json({ message: "Invalid appointment ID" });
  }

  if (typeof note !== "string" || !note.trim()) {
    return res.status(400).json({ message: "Note is required" });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [appointments] = await connection.execute<RowDataPacket[]>(
      `SELECT id, status
       FROM appointments
       WHERE id = ? AND doctor_id = ?
       FOR UPDATE`,
      [appointmentId, req.user.id],
    );

    if (appointments.length === 0 || appointments[0] === undefined) {
      await connection.rollback();
      return res.status(404).json({ message: "Appointment not found" });
    }

    if (appointments[0].status !== "ACCEPTED") {
      await connection.rollback();
      return res.status(400).json({
        message: "Notes can only be added to accepted appointments",
      });
    }

    const [existingNotes] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM doctor_notes WHERE appointment_id = ?",
      [appointmentId],
    );

    if (existingNotes.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        message: "A note already exists for this appointment",
      });
    }

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO doctor_notes (appointment_id, doctor_id, note)
       VALUES (?, ?, ?)`,
      [appointmentId, req.user.id, note.trim()],
    );

    await connection.commit();

    return res.status(201).json({
      message: "Doctor note added successfully",
      note_id: result.insertId,
      appointment_id: appointmentId,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create doctor note error:", error);
    return res.status(500).json({ message: "Internal server error" });
  } finally {
    connection?.release();
  }
};

// PATIENT / ASSIGNED DOCTOR: Read appointment note
export const getDoctorNote = async (req: AuthRequest, res: Response) => {
  try {
    const appointmentId = Number(req.params.appointmentId);

    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ message: "Invalid appointment ID" });
    }

    const userId = req.user!.id;
    const role = req.user!.role;

    const [notes] = await pool.execute<RowDataPacket[]>(
      `SELECT
         dn.id,
         dn.appointment_id,
         dn.doctor_id,
         dn.note,
         dn.created_at
       FROM doctor_notes dn
       JOIN appointments a ON a.id = dn.appointment_id
       WHERE dn.appointment_id = ?
       AND (
         (a.patient_id = ? AND ? = 'PATIENT')
         OR
         (a.doctor_id = ? AND ? = 'DOCTOR')
       )`,
      [appointmentId, userId, role, userId, role],
    );

    if (notes.length === 0) {
      return res.status(404).json({
        message: "Note not found or access denied",
      });
    }

    return res.json({ note: notes[0] });
  } catch (error) {
    console.error("Get doctor note error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
