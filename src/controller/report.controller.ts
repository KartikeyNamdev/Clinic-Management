import { Response } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { fileTypeFromFile } from "file-type";
import fs from "fs/promises";
import path from "path";
import { AuthRequest } from "../middleware/auth.middleware.js";
import pool from "../config/db.js";

const uploadDirectory = path.resolve("uploads/reports");

const allowedTypes: Record<string, string[]> = {
  pdf: ["pdf"],
  jpg: ["jpg"],
  jpeg: ["jpg"],
  png: ["png"],
};

// PATIENT: Upload one medical report
export const uploadReport = async (req: AuthRequest, res: Response) => {
  const file = req.file;

  try {
    if (!file) {
      return res
        .status(400)
        .json({ message: "Medical report file is required" });
    }

    const title = req.body.title;

    if (typeof title !== "string" || !title.trim()) {
      await fs.unlink(file.path);
      return res.status(400).json({ message: "Report title is required" });
    }

    if (title.trim().length > 150) {
      await fs.unlink(file.path);
      return res
        .status(400)
        .json({ message: "Title cannot exceed 150 characters" });
    }

    const detectedType = await fileTypeFromFile(file.path);
    const extension = path.extname(file.originalname).slice(1).toLowerCase();

    if (!detectedType || !allowedTypes[extension]?.includes(detectedType.ext)) {
      await fs.unlink(file.path);
      return res.status(400).json({
        message: "File content does not match an allowed report format",
      });
    }

    const relativePath = path.relative(process.cwd(), path.resolve(file.path));

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO medical_reports (patient_id, title, file_path)
       VALUES (?, ?, ?)`,
      [req.user!.id, title.trim(), relativePath],
    );

    return res.status(201).json({
      message: "Medical report uploaded successfully",
      report_id: result.insertId,
      title: title.trim(),
    });
  } catch (error) {
    if (file) {
      await fs.unlink(file.path).catch(() => undefined);
    }

    console.error("Upload report error:", error);
    return res.status(500).json({ message: "Could not upload report" });
  }
};

// PATIENT: List own reports
export const getMyReports = async (req: AuthRequest, res: Response) => {
  try {
    const [reports] = await pool.execute<RowDataPacket[]>(
      `SELECT id, title, created_at
       FROM medical_reports
       WHERE patient_id = ?
       ORDER BY created_at DESC`,
      [req.user!.id],
    );

    return res.json({ reports });
  } catch (error) {
    console.error("List reports error:", error);
    return res.status(500).json({ message: "Could not retrieve reports" });
  }
};

// PATIENT: Download own report
export const downloadReport = async (req: AuthRequest, res: Response) => {
  try {
    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ message: "Invalid report ID" });
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT title, file_path
       FROM medical_reports
       WHERE id = ? AND patient_id = ?`,
      [reportId, req.user!.id],
    );

    if (rows.length === 0 || rows[0] === undefined) {
      return res.status(404).json({ message: "Report not found" });
    }

    const filePath = path.resolve(process.cwd(), rows[0].file_path);
    const relative = path.relative(uploadDirectory, filePath);

    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      return res.status(400).json({ message: "Invalid report file path" });
    }

    await fs.access(filePath);

    return res.download(filePath, path.basename(filePath));
  } catch (error) {
    console.error("Download report error:", error);
    return res.status(404).json({ message: "Report file not found" });
  }
};

// PATIENT: Delete own report
export const deleteReport = async (req: AuthRequest, res: Response) => {
  try {
    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ message: "Invalid report ID" });
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT file_path
       FROM medical_reports
       WHERE id = ? AND patient_id = ?`,
      [reportId, req.user!.id],
    );

    if (rows.length === 0 || rows[0] === undefined) {
      return res.status(404).json({ message: "Report not found" });
    }

    await pool.execute(
      "DELETE FROM medical_reports WHERE id = ? AND patient_id = ?",
      [reportId, req.user!.id],
    );

    const filePath = path.resolve(process.cwd(), rows[0].file_path);
    await fs.unlink(filePath).catch((error) => {
      console.error("Could not remove report file:", error);
    });

    return res.json({ message: "Medical report deleted successfully" });
  } catch (error) {
    console.error("Delete report error:", error);
    return res.status(500).json({ message: "Could not delete report" });
  }
};
