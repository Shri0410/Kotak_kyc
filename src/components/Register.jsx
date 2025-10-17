import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import axios from "axios";
import "../contexts/Auth.css";

const Register = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();

  // Backend URL - using relative path for same origin
  const API_BASE = "http://localhost:5000/api";

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError("");
  };

  const testBackendConnection = async () => {
    try {
      setError("Testing connection...");
      const response = await axios.get(`${API_BASE}/test`);
      setError(`✅ Backend connected: ${response.data.message}`);

      // Clear success message after 3 seconds
      setTimeout(() => setError(""), 3000);
    } catch (err) {
      setError(`❌ Cannot connect to backend: ${err.message}`);
      console.error("Connection test failed:", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters long");
      setLoading(false);
      return;
    }

    try {
      console.log("Sending registration request...");

      const response = await axios.post(
        `${API_BASE}/register`,
        {
          name: formData.name.trim(),
          email: formData.email.toLowerCase().trim(),
          password: formData.password,
        },
        {
          timeout: 10000, // 10 second timeout
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      console.log("Registration successful:", response.data);

      // Store user data and token
      login(response.data.user, response.data.token);

      // Redirect to dashboard
      navigate("/dashboard");
    } catch (err) {
      console.error("Registration error:", err);

      if (err.code === "ECONNREFUSED" || err.code === "NETWORK_ERROR") {
        setError(
          "Cannot connect to server. Make sure backend is running on port 5000."
        );
      } else if (err.response) {
        // Server responded with error status
        setError(err.response.data.message || "Registration failed");
      } else if (err.request) {
        // Request was made but no response received
        setError("No response from server. Check if backend is running.");
      } else {
        // Other errors
        setError("Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Create Account</h1>
          <p>Sign up to get started with Dashboard</p>
        </div>

        {error && (
          <div
            className={`message ${
              error.includes("✅") ? "success-message" : "error-message"
            }`}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Enter your full name"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="Enter your email"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="Enter your password (min. 6 characters)"
              minLength="6"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              placeholder="Confirm your password"
              minLength="6"
              disabled={loading}
            />
          </div>

          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        {/* Connection Test Button */}
        <div style={{ textAlign: "center", marginTop: "15px" }}>
          <button
            type="button"
            onClick={testBackendConnection}
            className="test-connection-btn"
            style={{
              background: "transparent",
              color: "#667eea",
              border: "1px solid #667eea",
              padding: "8px 16px",
              borderRadius: "6px",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            Test Backend Connection
          </button>
        </div>

        <div className="auth-links">
          <p>
            Already have an account?{" "}
            <Link to="/login" className="link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
