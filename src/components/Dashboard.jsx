import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import axios from "axios";
import "./Dashboard.css";
import config from "../config";

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const API_BASE = config.API_BASE;
  const [formData, setFormData] = useState({
    // Personal Information
    firstName: "",
    middleName: "",
    lastName: "",

    // Contact Information
    mobileNumber: "",
    alternateNumber: "",
    email: "",
  });

  const [files, setFiles] = useState({
    aadhaarFront: null,
    aadhaarBack: null,
    panCard: null,
    educationCertificate: null,
    biometricMachine: null,
    civilScore: null,
  });

  const [previewUrls, setPreviewUrls] = useState({});

  useEffect(() => {
    // Initialize with user data if available
    if (user) {
      setFormData((prev) => ({
        ...prev,
        email: user.email || "",
        firstName: user.name ? user.name.split(" ")[0] : "",
        lastName: user.name ? user.name.split(" ").slice(-1)[0] : "",
      }));
    }
  }, [user]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e) => {
    const { name, files: fileList } = e.target;
    const file = fileList[0];

    if (file) {
      setFiles((prev) => ({
        ...prev,
        [name]: file,
      }));

      // Create preview URL
      const previewUrl = URL.createObjectURL(file);
      setPreviewUrls((prev) => ({
        ...prev,
        [name]: previewUrl,
      }));
    }
  };

  const capturePhoto = async (fieldName) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      // You would implement camera capture logic here
      // For now, we'll simulate file input click
      document.getElementById(`${fieldName}-upload`).click();
    } catch (error) {
      console.error("Error accessing camera:", error);
      alert("Cannot access camera. Please check permissions.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Basic validation
    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.mobileNumber ||
      !formData.email
    ) {
      alert(
        "Please fill in all required fields (First Name, Last Name, Mobile Number, Email)"
      );
      return;
    }

    // Mobile number validation
    if (!/^\d{10}$/.test(formData.mobileNumber)) {
      alert("Mobile number must be exactly 10 digits");
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      alert("Please enter a valid email address");
      return;
    }

    // Check if all required files are uploaded
    const requiredFiles = [
      "aadhaarFront",
      "aadhaarBack",
      "panCard",
      "educationCertificate",
      "biometricMachine",
      "civilScore",
    ];

    for (const fileField of requiredFiles) {
      if (!files[fileField]) {
        alert(
          `Please upload ${fileField.replace(/([A-Z])/g, " $1").toLowerCase()}`
        );
        return;
      }
    }

    setLoading(true);

    try {
      console.log("🔄 Submitting KYC application...", formData);

      // Create form data for submission
      const formDataToSend = new FormData();

      // Append all form data
      Object.keys(formData).forEach((key) => {
        if (formData[key] !== null && formData[key] !== undefined) {
          formDataToSend.append(key, formData[key]);
        }
      });

      // Append files
      Object.keys(files).forEach((key) => {
        if (files[key]) {
          formDataToSend.append(key, files[key]);
        }
      });

      const token = localStorage.getItem("token");
      console.log("📤 Sending KYC submission request...");

      const response = await axios.post(
        `${API_BASE}/api/kyc-submit`,
        formDataToSend,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            // Don't set Content-Type for FormData - let browser set it with boundary
          },
          timeout: 60000, // Increase timeout for file uploads
        }
      );

      console.log("✅ KYC Submission Success:", response.data);
      alert(
        "🎉 KYC submitted successfully! Your application ID: " +
          response.data.applicationId
      );

      // Reset form after successful submission
      setFormData({
        firstName: "",
        middleName: "",
        lastName: "",
        mobileNumber: "",
        alternateNumber: "",
        email: user?.email || "",
      });
      setFiles({
        aadhaarFront: null,
        aadhaarBack: null,
        panCard: null,
        educationCertificate: null,
        biometricMachine: null,
        civilScore: null,
      });
      setPreviewUrls({});

      // Clean up preview URLs
      Object.values(previewUrls).forEach((url) => URL.revokeObjectURL(url));
    } catch (error) {
      console.error("❌ KYC Submission Error:", error);

      let errorMessage = "Error submitting KYC. Please try again.";

      if (error.code === "ECONNREFUSED") {
        errorMessage =
          "Cannot connect to server. Please make sure the backend is running on port 5000.";
      } else if (error.response) {
        // Server responded with error status
        console.log("Error response data:", error.response.data);
        console.log("Error response status:", error.response.status);

        errorMessage =
          error.response.data?.message ||
          `Server error: ${error.response.status}`;

        // Handle specific error cases
        if (error.response.status === 413) {
          errorMessage = "File size too large. Please upload files under 10MB.";
        } else if (error.response.status === 400) {
          errorMessage =
            error.response.data.message || "Invalid data submitted.";
        }
      } else if (error.request) {
        // Request was made but no response received
        errorMessage =
          "No response from server. Please check your internet connection and ensure backend is running.";
      } else if (error.message.includes("timeout")) {
        errorMessage = "Request timeout. Please try again.";
      }

      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-content">
          <h1>KOTAK BANK KYC</h1>
          <div className="user-menu">
            <span>Welcome, {user?.name}</span>
            <button onClick={handleLogout} className="logout-btn">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="dashboard-main">
        <form onSubmit={handleSubmit} className="kyc-form">
          {/* Personal Information Section */}
          <div className="form-section">
            <h2>Personal Information</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>First Name *</label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter your first name"
                />
              </div>

              <div className="form-group">
                <label>Middle Name</label>
                <input
                  type="text"
                  name="middleName"
                  value={formData.middleName}
                  onChange={handleInputChange}
                  placeholder="Enter your middle name"
                />
              </div>

              <div className="form-group">
                <label>Last Name *</label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter your last name"
                />
              </div>
            </div>
          </div>

          {/* Contact Information Section */}
          <div className="form-section">
            <h2>Contact Information</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>Mobile Number *</label>
                <input
                  type="tel"
                  name="mobileNumber"
                  value={formData.mobileNumber}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter mobile number"
                  pattern="[0-9]{10}"
                />
              </div>

              <div className="form-group">
                <label>Alternate Number</label>
                <input
                  type="tel"
                  name="alternateNumber"
                  value={formData.alternateNumber}
                  onChange={handleInputChange}
                  placeholder="Enter alternate number"
                  pattern="[0-9]{10}"
                />
              </div>

              <div className="form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter email address"
                />
              </div>
            </div>
          </div>

          {/* Document Upload Section */}
          <div className="form-section">
            <h2>Required Documents</h2>

            <div className="document-upload-section">
              <div className="upload-grid">
                {/* Aadhaar Front */}
                <div className="upload-item">
                  <label>Aadhaar Card Front *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="aadhaarFront-upload"
                      name="aadhaarFront"
                      onChange={handleFileChange}
                      accept="image/*"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("aadhaarFront-upload").click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                    <button
                      type="button"
                      onClick={() => capturePhoto("aadhaarFront")}
                      className="camera-btn"
                    >
                      📷
                    </button>
                  </div>
                  {files.aadhaarFront && (
                    <div className="file-info">
                      <span>{files.aadhaarFront.name}</span>
                    </div>
                  )}
                  {previewUrls.aadhaarFront && (
                    <img
                      src={previewUrls.aadhaarFront}
                      alt="Aadhaar Front"
                      className="preview-image"
                    />
                  )}
                </div>

                {/* Aadhaar Back */}
                <div className="upload-item">
                  <label>Aadhaar Card Back *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="aadhaarBack-upload"
                      name="aadhaarBack"
                      onChange={handleFileChange}
                      accept="image/*"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("aadhaarBack-upload").click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                    <button
                      type="button"
                      onClick={() => capturePhoto("aadhaarBack")}
                      className="camera-btn"
                    >
                      📷
                    </button>
                  </div>
                  {files.aadhaarBack && (
                    <div className="file-info">
                      <span>{files.aadhaarBack.name}</span>
                    </div>
                  )}
                  {previewUrls.aadhaarBack && (
                    <img
                      src={previewUrls.aadhaarBack}
                      alt="Aadhaar Back"
                      className="preview-image"
                    />
                  )}
                </div>

                {/* PAN Card */}
                <div className="upload-item">
                  <label>PAN Card *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="panCard-upload"
                      name="panCard"
                      onChange={handleFileChange}
                      accept="image/*"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("panCard-upload").click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                    <button
                      type="button"
                      onClick={() => capturePhoto("panCard")}
                      className="camera-btn"
                    >
                      📷
                    </button>
                  </div>
                  {files.panCard && (
                    <div className="file-info">
                      <span>{files.panCard.name}</span>
                    </div>
                  )}
                  {previewUrls.panCard && (
                    <img
                      src={previewUrls.panCard}
                      alt="PAN Card"
                      className="preview-image"
                    />
                  )}
                </div>

                {/* Education Certificate */}
                <div className="upload-item">
                  <label>10th/12th Education Certificate *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="educationCertificate-upload"
                      name="educationCertificate"
                      onChange={handleFileChange}
                      accept="image/*,.pdf"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById("educationCertificate-upload")
                          .click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                  </div>
                  {files.educationCertificate && (
                    <div className="file-info">
                      <span>{files.educationCertificate.name}</span>
                    </div>
                  )}
                  {previewUrls.educationCertificate && (
                    <div className="file-preview">
                      {previewUrls.educationCertificate.includes("blob:") ? (
                        <img
                          src={previewUrls.educationCertificate}
                          alt="Education Certificate"
                          className="preview-image"
                        />
                      ) : (
                        "File Selected"
                      )}
                    </div>
                  )}
                </div>

                {/* Biometric Machine */}
                <div className="upload-item">
                  <label>Biometric Machine Model Number with Photo *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="biometricMachine-upload"
                      name="biometricMachine"
                      onChange={handleFileChange}
                      accept="image/*"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById("biometricMachine-upload")
                          .click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                    <button
                      type="button"
                      onClick={() => capturePhoto("biometricMachine")}
                      className="camera-btn"
                    >
                      📷
                    </button>
                  </div>
                  {files.biometricMachine && (
                    <div className="file-info">
                      <span>{files.biometricMachine.name}</span>
                    </div>
                  )}
                  {previewUrls.biometricMachine && (
                    <img
                      src={previewUrls.biometricMachine}
                      alt="Biometric Machine"
                      className="preview-image"
                    />
                  )}
                </div>

                {/* Civil Score */}
                <div className="upload-item">
                  <label>Civil Score Screenshot *</label>
                  <div className="upload-controls">
                    <input
                      type="file"
                      id="civilScore-upload"
                      name="civilScore"
                      onChange={handleFileChange}
                      accept="image/*"
                      required
                      style={{ display: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("civilScore-upload").click()
                      }
                      className="upload-btn"
                    >
                      Choose File
                    </button>
                    <button
                      type="button"
                      onClick={() => capturePhoto("civilScore")}
                      className="camera-btn"
                    >
                      📷
                    </button>
                  </div>
                  {files.civilScore && (
                    <div className="file-info">
                      <span>{files.civilScore.name}</span>
                    </div>
                  )}
                  {previewUrls.civilScore && (
                    <img
                      src={previewUrls.civilScore}
                      alt="Civil Score"
                      className="preview-image"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="form-actions">
            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? "Submitting KYC..." : "Submit KYC Application"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default Dashboard;
