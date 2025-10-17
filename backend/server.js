const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const { pool, initializeDatabase } = require("./database");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize database
initializeDatabase();

// Configure multer for file uploads
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });
// Serve static uploaded files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Middleware - Simple CORS configuration
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Authentication middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access token required" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Invalid or expired token" });
    }
    req.user = user;
    next();
  });
}

// In-memory storage
const users = [];
const passwordResetTokens = [];
const kycApplications = [];

const JWT_SECRET = process.env.JWT_SECRET || "dashboard-secret-key";

// Mock email transporter
const mockTransporter = {
  sendMail: (mailOptions) => {
    console.log("📧 Mock Email Sent:", {
      to: mailOptions.to,
      subject: mailOptions.subject,
    });
    return Promise.resolve({ messageId: "mock-message-id" });
  },
};

const emailTransporter = mockTransporter;

// Test routes
app.get("/api/test", (req, res) => {
  res.json({
    message: "✅ Backend is working!",
    timestamp: new Date().toISOString(),
    usersCount: users.length,
    kycApplicationsCount: kycApplications.length,
  });
});

app.get("/api/test-users", (req, res) => {
  res.json({
    totalUsers: users.length,
    users: users.map((u) => ({ email: u.email, name: u.name })),
  });
});

// Health check
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT 1 as test");
    res.json({
      status: "OK",
      server: "KYC Backend",
      port: PORT,
      database: "Connected",
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    res.json({
      status: "OK",
      server: "KYC Backend",
      port: PORT,
      database: "Disconnected",
      serverTime: new Date().toISOString(),
    });
  }
});
// Register endpoint
app.post("/api/register", async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }

    // Check if user exists
    const [existingUsers] = await connection.execute(
      "SELECT id FROM users WHERE email = ?",
      [email.toLowerCase()]
    );

    if (existingUsers.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    const userId = uuidv4();

    // Create user
    await connection.execute(
      "INSERT INTO users (id, email, password, name) VALUES (?, ?, ?, ?)",
      [userId, email.toLowerCase(), hashedPassword, name.trim()]
    );

    await connection.commit();

    console.log("✅ New user registered in database:", email);

    // Generate token
    const token = jwt.sign({ userId: userId }, JWT_SECRET, {
      expiresIn: "24h",
    });

    res.status(201).json({
      message: "User created successfully",
      token,
      user: { id: userId, email: email, name: name },
    });
  } catch (error) {
    await connection.rollback();
    console.error("💥 Register error:", error);
    res.status(500).json({ message: "Registration failed" });
  } finally {
    connection.release();
  }
});

// Login endpoint
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    // Find user in database
    const [users] = await pool.execute("SELECT * FROM users WHERE email = ?", [
      email.toLowerCase(),
    ]);

    if (users.length === 0) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const user = users[0];

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: "24h",
    });

    console.log("✅ User logged in:", user.email);

    res.json({
      message: "Login successful",
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

// Forgot Password
app.post("/api/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = users.find((user) => user.email === email.toLowerCase());

    // Always return success for security
    res.json({
      message:
        "If an account with that email exists, a reset link has been sent",
    });

    if (user) {
      const resetToken = uuidv4();
      const expiresAt = new Date(Date.now() + 3600000);

      // Remove existing tokens for this user
      const existingTokenIndex = passwordResetTokens.findIndex(
        (t) => t.userId === user.id
      );
      if (existingTokenIndex > -1) {
        passwordResetTokens.splice(existingTokenIndex, 1);
      }

      passwordResetTokens.push({
        token: resetToken,
        userId: user.id,
        expiresAt,
      });

      const resetLink = `http://localhost:3000/reset-password?token=${resetToken}`;

      await emailTransporter.sendMail({
        from: "noreply@kotakbank.com",
        to: email,
        subject: "Password Reset Request - Kotak Bank",
        html: `
          <div style="font-family: Arial, sans-serif;">
            <h2>Password Reset Request</h2>
            <p>Click the link below to reset your password:</p>
            <a href="${resetLink}">Reset Password</a>
            <p>This link will expire in 1 hour.</p>
          </div>
        `,
      });

      console.log("📧 Password reset email sent to:", email);
    }
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({ message: "Failed to process request" });
  }
});

// Reset Password
app.post("/api/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ message: "Token and new password are required" });
    }

    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters long" });
    }

    const resetToken = passwordResetTokens.find((t) => t.token === token);
    if (!resetToken) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    if (resetToken.expiresAt < new Date()) {
      const tokenIndex = passwordResetTokens.indexOf(resetToken);
      passwordResetTokens.splice(tokenIndex, 1);
      return res.status(400).json({ message: "Token has expired" });
    }

    const user = users.find((u) => u.id === resetToken.userId);
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    user.password = await bcrypt.hash(newPassword, 12);

    const tokenIndex = passwordResetTokens.indexOf(resetToken);
    passwordResetTokens.splice(tokenIndex, 1);

    console.log("✅ Password reset for user:", user.email);

    res.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ message: "Failed to reset password" });
  }
});

// Dashboard protected route
app.get("/api/dashboard", authenticateToken, (req, res) => {
  try {
    const user = users.find((u) => u.id === req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      message: "Dashboard data",
      user: { id: user.id, email: user.email, name: user.name },
      stats: {
        totalUsers: users.length,
        kycApplications: kycApplications.length,
        pendingKYC: kycApplications.filter((app) => app.status === "pending")
          .length,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ message: "Failed to fetch dashboard data" });
  }
});

// KYC Application Routes

// Submit KYC application with file uploads - FIXED VERSION
app.post(
  "/api/kyc-submit",
  authenticateToken,
  upload.fields([
    { name: "aadhaarFront", maxCount: 1 },
    { name: "aadhaarBack", maxCount: 1 },
    { name: "panCard", maxCount: 1 },
    { name: "educationCertificate", maxCount: 1 },
    { name: "biometricMachine", maxCount: 1 },
    { name: "civilScore", maxCount: 1 },
  ]),
  async (req, res) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const {
        firstName,
        middleName,
        lastName,
        mobileNumber,
        alternateNumber,
        email,
      } = req.body;

      if (!firstName || !lastName || !mobileNumber || !email) {
        return res.status(400).json({
          message:
            "First name, last name, mobile number, and email are required",
        });
      }

      const [users] = await connection.execute(
        "SELECT id FROM users WHERE id = ?",
        [req.user.userId]
      );
      if (users.length === 0)
        return res.status(404).json({ message: "User not found" });

      const requiredFiles = [
        "aadhaarFront",
        "aadhaarBack",
        "panCard",
        "educationCertificate",
        "biometricMachine",
        "civilScore",
      ];
      for (const field of requiredFiles) {
        if (!req.files || !req.files[field]) {
          return res
            .status(400)
            .json({ message: `Required document missing: ${field}` });
        }
      }

      const applicationId = uuidv4();

      // Insert KYC application
      await connection.execute(
        `INSERT INTO kyc_applications (id, user_id, first_name, middle_name, last_name, mobile_number, alternate_number, email, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          applicationId,
          req.user.userId,
          firstName,
          middleName || "",
          lastName,
          mobileNumber,
          alternateNumber || "",
          email.toLowerCase(),
        ]
      );

      // Save documents with file paths
      const documentTypes = {
        aadhaarFront: "aadhaar_front",
        aadhaarBack: "aadhaar_back",
        panCard: "pan_card",
        educationCertificate: "education_certificate",
        biometricMachine: "biometric_machine",
        civilScore: "civil_score",
      };

      for (const [fieldName, docType] of Object.entries(documentTypes)) {
        const file = req.files[fieldName][0];
        await connection.execute(
          `INSERT INTO kyc_documents (id, application_id, document_type, file_name, file_path, mime_type, file_size) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            uuidv4(),
            applicationId,
            docType,
            file.originalname,
            `uploads/${file.filename}`,
            file.mimetype,
            file.size,
          ]
        );
      }

      await connection.commit();
      res.status(201).json({
        message: "KYC submitted successfully",
        applicationId,
        status: "pending",
      });
    } catch (error) {
      await connection.rollback();
      console.error(error);
      res
        .status(500)
        .json({ message: "Failed to submit KYC", error: error.message });
    } finally {
      connection.release();
    }
  }
);

app.get("/api/kyc-applications/:id", authenticateToken, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const [applications] = await connection.execute(
      "SELECT * FROM kyc_applications WHERE id = ?",
      [req.params.id]
    );

    if (!applications.length)
      return res.status(404).json({ message: "Application not found" });

    const application = applications[0];

    const [docs] = await connection.execute(
      "SELECT id, document_type, file_name, file_path FROM kyc_documents WHERE application_id = ?",
      [req.params.id]
    );

    // Convert file paths to full URLs
    const documents = docs.map((doc) => ({
      ...doc,
      url: `${req.protocol}://${req.get("host")}/${doc.file_path}`,
    }));

    // Merge documents inside application
    res.json({ application: { ...application, documents } });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch application details",
      error: error.message,
    });
  } finally {
    connection.release();
  }
});

app.get("/api/kyc-applications", authenticateToken, async (req, res) => {
  try {
    console.log("📋 Fetching user KYC applications for user:", req.user.userId);

    const [applications] = await pool.execute(
      `SELECT * FROM kyc_applications WHERE user_id = ? ORDER BY submitted_at DESC`,
      [req.user.userId]
    );

    const formattedApplications = applications.map((app) => ({
      id: app.id,
      personalInfo: {
        firstName: app.first_name,
        middleName: app.middle_name,
        lastName: app.last_name,
        mobileNumber: app.mobile_number,
        alternateNumber: app.alternate_number,
        email: app.email,
      },
      status: app.status,
      submittedAt: app.submitted_at,
      approvedAt: app.approved_at,
    }));

    res.json({
      applications: formattedApplications,
      total: applications.length,
      pending: applications.filter((app) => app.status === "pending").length,
    });
  } catch (error) {
    console.error("Get user KYC applications error:", error);
    res.status(500).json({ message: "Failed to fetch applications" });
  }
});

// Get ALL KYC applications (Admin only)
app.get("/api/admin/kyc-applications", authenticateToken, async (req, res) => {
  try {
    console.log("📋 Fetching ALL KYC applications for admin...");

    // Check if user is admin
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Access denied. Admin only." });
    }

    const [applications] = await pool.execute(`
      SELECT 
        ka.id,
        ka.first_name,
        ka.middle_name,
        ka.last_name,
        ka.mobile_number,
        ka.alternate_number,
        ka.email,
        ka.status,
        ka.submitted_at,
        ka.approved_at,
        u.name as user_name,
        u.email as user_email
      FROM kyc_applications ka
      LEFT JOIN users u ON ka.user_id = u.id
      ORDER BY ka.submitted_at DESC
    `);

    console.log(`✅ Found ${applications.length} KYC applications for admin`);

    const formattedApplications = applications.map((app) => ({
      id: app.id,
      personalInfo: {
        firstName: app.first_name,
        middleName: app.middle_name,
        lastName: app.last_name,
        mobileNumber: app.mobile_number,
        alternateNumber: app.alternate_number,
        email: app.email,
      },
      status: app.status,
      submittedAt: app.submitted_at,
      approvedAt: app.approved_at,
      user: {
        name: app.user_name,
        email: app.user_email,
      },
    }));

    res.json({
      applications: formattedApplications,
      total: applications.length,
      pending: applications.filter((app) => app.status === "pending").length,
      approved: applications.filter((app) => app.status === "approved").length,
    });
  } catch (error) {
    console.error("💥 Get admin KYC applications error:", error);
    res.status(500).json({
      message: "Failed to fetch applications",
      error: error.message,
    });
  }
});

// KYC Admin Login (Separate from regular user login)
app.post("/api/kyc-admin/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    // Hardcoded admin credentials for demo
    const adminCredentials = {
      email: "admin@kotakbank.com",
      password: "admin123", // In production, use proper hashing
      name: "KYC Admin",
      role: "admin",
    };

    if (
      email !== adminCredentials.email ||
      password !== adminCredentials.password
    ) {
      return res.status(400).json({ message: "Invalid admin credentials" });
    }

    const token = jwt.sign(
      {
        userId: "admin-user-id",
        role: "admin",
        email: adminCredentials.email,
      },
      JWT_SECRET,
      {
        expiresIn: "24h",
      }
    );

    console.log("✅ KYC Admin logged in:", email);

    res.json({
      message: "Admin login successful",
      token,
      user: {
        id: "admin-user-id",
        email: adminCredentials.email,
        name: adminCredentials.name,
        role: "admin",
      },
    });
  } catch (error) {
    console.error("KYC Admin login error:", error);
    res.status(500).json({ message: "Admin login failed" });
  }
});

// Approve KYC application
app.post("/api/kyc-approve/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.execute(
      `UPDATE kyc_applications SET status = 'approved', approved_at = NOW(), approved_by = ? WHERE id = ?`,
      [req.user.userId, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Application not found" });
    }

    // Get application details for email
    const [applications] = await pool.execute(
      `SELECT * FROM kyc_applications WHERE id = ?`,
      [id]
    );

    if (applications.length > 0) {
      const application = applications[0];
      await sendApprovalEmails(application);
    }

    console.log("✅ KYC Application Approved:", id);

    res.json({
      message: "KYC application approved successfully",
      applicationId: id,
    });
  } catch (error) {
    console.error("KYC approval error:", error);
    res.status(500).json({ message: "Failed to approve KYC application" });
  }
});

// Email sending function
async function sendApprovalEmails(application) {
  try {
    // Email to candidate
    const candidateEmail = {
      from: "noreply@kotakbank.com",
      to: application.email,
      subject: "KYC Application Approved - Kotak Bank",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #10b981;">KYC Application Approved</h2>
          <p>Dear ${application.first_name} ${application.last_name},</p>
          <p>We are pleased to inform you that your KYC application has been approved successfully.</p>
          
          <div style="background: #f8fafc; padding: 1rem; border-radius: 8px; margin: 1rem 0;">
            <h3 style="color: #374151;">Application Details:</h3>
            <p><strong>Application ID:</strong> ${application.id}</p>
            <p><strong>Name:</strong> ${application.first_name} ${
        application.middle_name || ""
      } ${application.last_name}</p>
            <p><strong>Mobile:</strong> ${application.mobile_number}</p>
            <p><strong>Approval Date:</strong> ${new Date().toLocaleDateString()}</p>
          </div>
          
          <p>Your account is now fully activated and ready to use.</p>
          <p>Thank you for choosing Kotak Bank!</p>
          
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 2rem 0;">
          <p style="color: #64748b; font-size: 0.875rem;">
            This is an automated message from Kotak Bank KYC System.
          </p>
        </div>
      `,
    };

    await emailTransporter.sendMail(candidateEmail);
    console.log("📧 Approval email sent to:", application.email);
  } catch (error) {
    console.error("Email sending error:", error);
  }
}

// Available routes
app.get("/api/routes", (req, res) => {
  const routes = [
    "GET /api/test",
    "GET /api/health",
    "POST /api/register",
    "POST /api/login",
    "POST /api/kyc-submit",
    "GET /api/kyc-applications",
  ];
  res.json({ message: "Available routes", routes });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Error handler
app.use((error, req, res, next) => {
  console.error("💥 Server Error:", error);
  res.status(500).json({
    message: "Internal server error",
    error: error.message,
  });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🧪 Test endpoint: http://localhost:${PORT}/api/test`);
});
