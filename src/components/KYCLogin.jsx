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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { kycLogin } = useKYCAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // FIXED: Added /api/ to the endpoint
      const response = await axios.post(
        `${config.API_BASE}/api/kyc-admin/login`, // CHANGED THIS LINE
        formData
      );

      kycLogin(response.data.user, response.data.token);
      navigate("/kyc-review");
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

  // Auto-fill demo credentials for testing
  const fillDemoCredentials = () => {
    setFormData({
      email: config.KYC_ADMIN_EMAIL,
      password: config.KYC_ADMIN_PASSWORD,
    });
  };

  return (
    <div className="kyc-auth-container">
      <div className="kyc-auth-card">
        <div className="kyc-auth-header">
          <h1>{config.APP_NAME} - KYC REVIEW</h1>
          <p>Admin Login Portal</p>
        </div>

        {error && <div className="kyc-error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="kyc-auth-form">
          <div className="kyc-form-group">
            <label htmlFor="email">Admin Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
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
              onChange={handleChange}
              required
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="kyc-auth-button" disabled={loading}>
            {loading ? "Signing In..." : "Sign In as Admin"}
          </button>
        </form>

        {/* Demo Credentials Button */}
        <div className="kyc-demo-section">
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="kyc-demo-btn"
          >
            Fill Demo Credentials
          </button>
        </div>

        <div className="kyc-auth-links">
          <p>
            <Link to="/login" className="kyc-link">
              Back to User Login
            </Link>
          </p>
        </div>

        {/* Demo Credentials Info */}
        <div className="kyc-demo-credentials">
          <h4>Demo Admin Credentials:</h4>
          <p>
            <strong>Email:</strong> {config.KYC_ADMIN_EMAIL}
          </p>
          <p>
            <strong>Password:</strong> {config.KYC_ADMIN_PASSWORD}
          </p>
          <p className="kyc-note">
            Make sure backend is running on localhost:5000
          </p>
        </div>
      </div>
    </div>
  );
};

export default KYCLogin;
