import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { RowDataPacket, ResultSetHeader } from "mysql2";

export const register = async (req: Request, res: Response) => {
  const connection = await pool.getConnection();

  try {
    const { name, email, password, role, specialization } = req.body;

    if (!name || !email || !password || !role) {
      return res
        .status(400)
        .json({ message: "All required fields must be provided" });
    }

    if (!["PATIENT", "DOCTOR"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    if (role === "DOCTOR" && !specialization) {
      return res
        .status(400)
        .json({ message: "Specialization is required for doctors" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await connection.beginTransaction();

    const [result] = await connection.execute<ResultSetHeader>(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name, email, hashedPassword, role],
    );

    const userId = result.insertId;

    if (role === "PATIENT") {
      await connection.execute(
        "INSERT INTO patient_profiles (user_id) VALUES (?)",
        [userId],
      );
    } else {
      await connection.execute(
        "INSERT INTO doctor_profiles (user_id, specialization) VALUES (?, ?)",
        [userId, specialization],
      );
    }

    await connection.commit();

    return res.status(201).json({
      message: "Registration successful",
      user: { id: userId, name, email, role },
    });
  } catch (error: any) {
    await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Email already registered" });
    }

    console.error(error);
    return res.status(500).json({ message: "Registration failed" });
  } finally {
    connection.release();
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id, name, email, password, role FROM users WHERE email = ?",
      [email],
    );

    if (!rows.length) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = rows[0];

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is not configured");
    }

    const token = jwt.sign({ id: user.id, role: user.role }, secret, {
      expiresIn: "1d",
    });

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Login failed" });
  }
};
