import { Request, Response } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import pool from "../config/db.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { sendEmail } from "../services/email.service.js";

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
      `SELECT u.id, u.name, u.email
   FROM users u
   WHERE u.id = ? AND u.role = 'DOCTOR'`,
      [doctorId],
    );

    if (doctors.length === 0 || doctors[0] === undefined) {
      return res.status(404).json({ message: "Doctor not found" });
    }
    const doctor = doctors[0];
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO appointments
       (patient_id, doctor_id, appointment_date, reason)
       VALUES (?, ?, ?, ?)`,
      [req.user!.id, doctorId, date, reason.trim()],
    );

    const [patients] = await pool.execute<RowDataPacket[]>(
      "SELECT name FROM users WHERE id = ?",
      [req.user!.id],
    );

    await sendEmail(
      doctor.email,
      "New Appointment Request - Clinic",
      `
    <h2>New Appointment Request</h2>
    <p>Hello Dr. ${doctor.name},</p>
    <p>You have received a new appointment request.</p>
    <p><strong>Patient:</strong> ${patients[0]?.name ?? "Patient"}</p>
    <p><strong>Date:</strong> ${date.toLocaleString()}</p>
    <p><strong>Reason:</strong> ${reason.trim()}</p>
    <p>Please log in to your clinic system to respond.</p>
  `,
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
      `SELECT
     a.id,
     a.status,
     u.name AS patient_name,
     u.email AS patient_email
   FROM appointments a
   JOIN users u ON u.id = a.patient_id
   WHERE a.id = ? AND a.doctor_id = ?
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

    if (status === "ACCEPTED" || status === "REJECTED") {
      const appointment = rows[0];

      await sendEmail(
        appointment.patient_email,
        `Appointment ${status} - Clinic`,
        `
      <h2>Appointment ${status}</h2>
      <p>Hello ${appointment.patient_name},</p>
      <p>Your appointment request has been
      <strong>${status.toLowerCase()}</strong> by your doctor.</p>
      <p><strong>Appointment ID:</strong> ${appointmentId}</p>
      <p>Please log in to your clinic system for details.</p>
    `,
      );
    }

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
