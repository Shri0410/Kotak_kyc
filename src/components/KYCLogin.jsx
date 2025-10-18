import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useKYCAuth } from "../contexts/KYCAuthContext";
import axios from "axios";
import config from "../config";
import "./KYCAuth.css";

const KYCLogin = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [registerData, setRegisterData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [resetPasswordData, setResetPasswordData] = useState({
    token: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [activeMode, setActiveMode] = useState("login"); // 'login', 'register', 'forgot', 'reset'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const { kycLogin } = useKYCAuth();
  const navigate = useNavigate();

  // Check if reset token exists in URL
  React.useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get("token");
    if (resetToken) {
      setActiveMode("reset");
      setResetPasswordData((prev) => ({ ...prev, token: resetToken }));
    }
  }, []);

  const handleLoginChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const handleRegisterChange = (e) => {
    setRegisterData({
      ...registerData,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const handleResetPasswordChange = (e) => {
    setResetPasswordData({
      ...resetPasswordData,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await axios.post(
        `${config.API_BASE}/api/kyc-admin/login`,
        formData
      );

      kycLogin(response.data.user, response.data.token);
      setSuccess("Login successful! Redirecting...");
      setTimeout(() => navigate("/kyc-review"), 1000);
    } catch (err) {
      console.error("Login error:", err);
      if (err.response) {
        setError(err.response.data?.message || "Login failed");
      } else if (err.request) {
        setError(
          "Cannot connect to server. Please check if backend is running."
        );
      } else {
        setError("Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    // Validation
    if (registerData.password !== registerData.confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (registerData.password.length < 6) {
      setError("Password must be at least 6 characters long");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(
        `${config.API_BASE}/api/kyc-admin/register`,
        registerData
      );

      setSuccess("Admin registration successful! You can now login.");
      setActiveMode("login");
      // Auto-fill login form with registered email
      setFormData((prev) => ({ ...prev, email: registerData.email }));
    } catch (err) {
      console.error("Registration error:", err);
      if (err.response) {
        setError(err.response.data?.message || "Registration failed");
      } else if (err.request) {
        setError(
          "Cannot connect to server. Please check if backend is running."
        );
      } else {
        setError("Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (!forgotPasswordEmail) {
      setError("Please enter your admin email");
      setLoading(false);
      return;
    }

    try {
      await axios.post(`${config.API_BASE}/api/kyc-admin/forgot-password`, {
        email: forgotPasswordEmail,
      });

      setSuccess(
        "If an admin account exists with this email, a reset link has been sent."
      );
      setForgotPasswordEmail("");
    } catch (err) {
      console.error("Forgot password error:", err);
      if (err.response) {
        setError(err.response.data?.message || "Request failed");
      } else if (err.request) {
        setError(
          "Cannot connect to server. Please check if backend is running."
        );
      } else {
        setError("Request failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (resetPasswordData.newPassword !== resetPasswordData.confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (resetPasswordData.newPassword.length < 6) {
      setError("Password must be at least 6 characters long");
      setLoading(false);
      return;
    }

    try {
      await axios.post(`${config.API_BASE}/api/kyc-admin/reset-password`, {
        token: resetPasswordData.token,
        newPassword: resetPasswordData.newPassword,
      });

      setSuccess(
        "Password reset successfully! You can now login with your new password."
      );
      setActiveMode("login");
      setResetPasswordData({
        token: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      console.error("Reset password error:", err);
      if (err.response) {
        setError(err.response.data?.message || "Password reset failed");
      } else if (err.request) {
        setError(
          "Cannot connect to server. Please check if backend is running."
        );
      } else {
        setError("Password reset failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="kyc-auth-container">
      <div className="kyc-auth-card">
        <div className="kyc-auth-header">
          <h1>{config.APP_NAME} - KYC REVIEW</h1>
          <p>Admin Portal</p>
        </div>

        {/* Mode Tabs */}
        <div className="kyc-auth-tabs">
          <button
            className={`kyc-tab ${activeMode === "login" ? "active" : ""}`}
            onClick={() => setActiveMode("login")}
          >
            Login
          </button>
          <button
            className={`kyc-tab ${activeMode === "register" ? "active" : ""}`}
            onClick={() => setActiveMode("register")}
          >
            Register
          </button>
          <button
            className={`kyc-tab ${activeMode === "forgot" ? "active" : ""}`}
            onClick={() => setActiveMode("forgot")}
          >
            Forgot Password
          </button>
        </div>

        {error && <div className="kyc-error-message">{error}</div>}
        {success && <div className="kyc-success-message">{success}</div>}

        {/* Login Form */}
        {activeMode === "login" && (
          <form onSubmit={handleLoginSubmit} className="kyc-auth-form">
            <div className="kyc-form-group">
              <label htmlFor="email">Admin Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleLoginChange}
                required
                placeholder="Enter admin email"
              />
            </div>

            <div className="kyc-form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleLoginChange}
                required
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              className="kyc-auth-button"
              disabled={loading}
            >
              {loading ? "Signing In..." : "Sign In as Admin"}
            </button>
          </form>
        )}

        {/* Register Form */}
        {activeMode === "register" && (
          <form onSubmit={handleRegisterSubmit} className="kyc-auth-form">
            <div className="kyc-form-group">
              <label htmlFor="name">Full Name</label>
              <input
                type="text"
                id="name"
                name="name"
                value={registerData.name}
                onChange={handleRegisterChange}
                required
                placeholder="Enter your full name"
              />
            </div>

            <div className="kyc-form-group">
              <label htmlFor="registerEmail">Admin Email</label>
              <input
                type="email"
                id="registerEmail"
                name="email"
                value={registerData.email}
                onChange={handleRegisterChange}
                required
                placeholder="Enter admin email"
              />
            </div>

            <div className="kyc-form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                value={registerData.password}
                onChange={handleRegisterChange}
                required
                placeholder="Enter password (min 6 characters)"
              />
            </div>

            <div className="kyc-form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={registerData.confirmPassword}
                onChange={handleRegisterChange}
                required
                placeholder="Confirm password"
              />
            </div>

            <button
              type="submit"
              className="kyc-auth-button"
              disabled={loading}
            >
              {loading ? "Registering..." : "Register as Admin"}
            </button>
          </form>
        )}

        {/* Forgot Password Form */}
        {activeMode === "forgot" && (
          <form onSubmit={handleForgotPasswordSubmit} className="kyc-auth-form">
            <div className="kyc-form-group">
              <label htmlFor="forgotEmail">Admin Email</label>
              <input
                type="email"
                id="forgotEmail"
                name="forgotEmail"
                value={forgotPasswordEmail}
                onChange={(e) => setForgotPasswordEmail(e.target.value)}
                required
                placeholder="Enter your admin email"
              />
            </div>

            <button
              type="submit"
              className="kyc-auth-button"
              disabled={loading}
            >
              {loading ? "Sending Reset Link..." : "Send Reset Link"}
            </button>
          </form>
        )}

        {/* Reset Password Form */}
        {activeMode === "reset" && (
          <form onSubmit={handleResetPasswordSubmit} className="kyc-auth-form">
            <div className="kyc-form-group">
              <label htmlFor="newPassword">New Password</label>
              <input
                type="password"
                id="newPassword"
                name="newPassword"
                value={resetPasswordData.newPassword}
                onChange={handleResetPasswordChange}
                required
                placeholder="Enter new password (min 6 characters)"
              />
            </div>

            <div className="kyc-form-group">
              <label htmlFor="resetConfirmPassword">Confirm New Password</label>
              <input
                type="password"
                id="resetConfirmPassword"
                name="confirmPassword"
                value={resetPasswordData.confirmPassword}
                onChange={handleResetPasswordChange}
                required
                placeholder="Confirm new password"
              />
            </div>

            <button
              type="submit"
              className="kyc-auth-button"
              disabled={loading}
            >
              {loading ? "Resetting Password..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="kyc-auth-links">
          <p>
            <Link to="/login" className="kyc-link">
              Back to User Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default KYCLogin;
