// database.js
const mysql = require("mysql2/promise");
require("dotenv").config();

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "kyc_system",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Initialize database tables
async function initializeDatabase() {
  let connection;
  try {
    connection = await pool.getConnection();
    console.log("✅ Connected to MySQL database");

    // Create users table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(36) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        role ENUM('user', 'admin') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create kyc_applications table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS kyc_applications (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        first_name VARCHAR(255) NOT NULL,
        middle_name VARCHAR(255),
        last_name VARCHAR(255) NOT NULL,
        mobile_number VARCHAR(20) NOT NULL,
        alternate_number VARCHAR(20),
        email VARCHAR(255) NOT NULL,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_at TIMESTAMP NULL,
        approved_by VARCHAR(36),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Create kyc_documents table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS kyc_documents (
        id VARCHAR(36) PRIMARY KEY,
        application_id VARCHAR(36) NOT NULL,
        document_type ENUM('aadhaar_front', 'aadhaar_back', 'pan_card', 'education_certificate', 'biometric_machine', 'civil_score') NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_data LONGBLOB NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        file_size INT NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (application_id) REFERENCES kyc_applications(id)
      )
    `);

    console.log("✅ Database tables initialized successfully");
  } catch (error) {
    console.error("💥 Database initialization error:", error.message);

    // If database doesn't exist, try to create it
    if (error.code === "ER_BAD_DB_ERROR") {
      console.log("📁 Creating database...");
      const tempPool = mysql.createPool({
        host: dbConfig.host,
        user: dbConfig.user,
        password: dbConfig.password,
      });

      await tempPool.execute(
        `CREATE DATABASE IF NOT EXISTS ${dbConfig.database}`
      );
      await tempPool.end();
      console.log("✅ Database created, please restart the server");
    }
  } finally {
    if (connection) connection.release();
  }
}

// Test database connection
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log("✅ Database connection test successful");
    connection.release();
    return true;
  } catch (error) {
    console.error("💥 Database connection failed:", error.message);
    return false;
  }
}

module.exports = {
  pool,
  initializeDatabase,
  testConnection,
};
