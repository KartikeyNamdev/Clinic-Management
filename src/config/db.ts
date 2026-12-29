import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "clinic_user",
  password: process.env.DB_PASSWORD ?? "clinic123",
  database: process.env.DB_NAME ?? "clinic_db",
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
  allowPublicKeyRetrieval: true,
});

export default pool;
