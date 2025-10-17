import React, { useState, useEffect } from "react";
import { useKYCAuth } from "../contexts/KYCAuthContext";
import axios from "axios";
import config from "../config";
import "./KYCReview.css";

const PLACEHOLDER_IMG = "https://via.placeholder.com/400x250?text=No+Image";

const KYCReview = () => {
  const { kycUser, kycLogout } = useKYCAuth();
  const [applications, setApplications] = useState([]);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("pending");
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    fetchKYCApplications();
  }, []);

  const SafeImage = ({ src, alt, className }) => {
    const [imgSrc, setImgSrc] = useState(src);

    const handleError = () => setImgSrc(PLACEHOLDER_IMG);

    return (
      <img src={imgSrc} alt={alt} onError={handleError} className={className} />
    );
  };

  const fetchKYCApplications = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("kyc_token");
      console.log("🔄 Fetching ALL KYC applications for admin...");

      if (!token) {
        setError("No authentication token found. Please login again.");
        kycLogout();
        return;
      }

      // FIXED: Use the admin-specific endpoint
      const response = await axios.get(
        `${config.API_BASE}/api/admin/kyc-applications`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );

      console.log("✅ ALL KYC Applications response:", response.data);
      setApplications(response.data.applications || []);
    } catch (error) {
      console.error("❌ Error fetching KYC applications:", error);

      if (error.response) {
        const status = error.response.status;
        const message =
          error.response.data?.message || `Server error: ${status}`;

        if (status === 401) {
          setError("Session expired. Please login again.");
          kycLogout();
        } else if (status === 403) {
          setError("Access denied. Admin privileges required.");
          // Fallback: show mock data for demo
          setApplications(getMockApplications());
        } else if (status === 404) {
          setError("Admin endpoint not found. Using demo data.");
          setApplications(getMockApplications());
        } else {
          setError(`Server error: ${message}`);
        }
      } else if (error.request) {
        setError("Cannot connect to server. Showing demo data.");
        setApplications(getMockApplications());
      } else {
        setError("Unexpected error: " + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Mock data for demo purposes
  const getMockApplications = () => {
    return [
      {
        id: "mock-1",
        personalInfo: {
          firstName: "John",
          middleName: "Michael",
          lastName: "Doe",
          email: "john.doe@example.com",
          mobileNumber: "9876543210",
          alternateNumber: "9876543211",
        },
        status: "pending",
        submittedAt: new Date().toISOString(),
        user: {
          name: "John Doe",
          email: "john.doe@example.com",
        },
      },
      {
        id: "mock-2",
        personalInfo: {
          firstName: "Jane",
          middleName: "Elizabeth",
          lastName: "Smith",
          email: "jane.smith@example.com",
          mobileNumber: "9876543212",
          alternateNumber: "",
        },
        status: "approved",
        submittedAt: new Date(Date.now() - 86400000).toISOString(),
        approvedAt: new Date().toISOString(),
        user: {
          name: "Jane Smith",
          email: "jane.smith@example.com",
        },
      },
      {
        id: "mock-3",
        personalInfo: {
          firstName: "Robert",
          middleName: "James",
          lastName: "Johnson",
          email: "robert.j@example.com",
          mobileNumber: "9876543213",
          alternateNumber: "9876543214",
        },
        status: "pending",
        submittedAt: new Date(Date.now() - 172800000).toISOString(),
        user: {
          name: "Robert Johnson",
          email: "robert.j@example.com",
        },
      },
    ];
  };

  const fetchApplicationDetails = async (applicationId) => {
    try {
      const token = localStorage.getItem("kyc_token");
      const response = await axios.get(
        `${config.API_BASE}/api/kyc-applications/${applicationId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );

      const appData = response.data.application;

      if (!appData) {
        console.error("No application data found.");
        return;
      }

      // Normalize data for the component
      const normalizedApp = {
        id: appData.id,
        personalInfo: {
          firstName: appData.first_name || "",
          middleName: appData.middle_name || "",
          lastName: appData.last_name || "",
          email: appData.email || "",
          mobileNumber: appData.mobile_number || "",
          alternateNumber: appData.alternate_number || "",
        },
        status: appData.status || "",
        submittedAt: appData.submitted_at || "",
        approvedAt: appData.approved_at || "",
        // FIX: Ensure 'url' property matches rendering
        documents: (appData.documents || []).map((doc) => ({
          id: doc.id,
          documentType: doc.document_type,
          url: doc.file_path
            ? `${config.API_BASE}/${doc.file_path}` // real backend URL
            : "", // fallback
        })),
      };

      setSelectedApplication(normalizedApp);
    } catch (error) {
      console.error("Error fetching application details:", error);
    }
  };

  const handleApprove = async (applicationId) => {
    if (
      !window.confirm(
        "Are you sure you want to approve this KYC application? This will send approval emails to both candidate and bank."
      )
    ) {
      return;
    }

    setApproving(true);
    try {
      const token = localStorage.getItem("kyc_token");

      // For mock applications, simulate approval
      if (applicationId.startsWith("mock-")) {
        setTimeout(() => {
          setApplications((prev) =>
            prev.map((app) =>
              app.id === applicationId
                ? {
                    ...app,
                    status: "approved",
                    approvedAt: new Date().toISOString(),
                  }
                : app
            )
          );
          setSelectedApplication((prev) =>
            prev
              ? {
                  ...prev,
                  status: "approved",
                  approvedAt: new Date().toISOString(),
                }
              : null
          );
          alert("✅ KYC application approved successfully! (Demo)");
          setApproving(false);
        }, 1000);
        return;
      }

      const response = await axios.post(
        `${config.API_BASE}/api/kyc-approve/${applicationId}`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      alert("✅ KYC application approved successfully! Emails have been sent.");

      // Refresh applications list and clear selection
      await fetchKYCApplications();
      setSelectedApplication(null);
    } catch (error) {
      console.error("Error approving KYC:", error);
      const errorMsg =
        error.response?.data?.message || "Failed to approve KYC application";
      alert(`❌ ${errorMsg}`);
    } finally {
      setApproving(false);
    }
  };

  const handleLogout = () => {
    kycLogout();
  };

  const openImagePopup = (imageUrl, documentName) => {
    setSelectedImage({ url: imageUrl, name: documentName });
  };

  const closeImagePopup = () => {
    setSelectedImage(null);
  };

  // Filter applications based on active tab
  const filteredApplications = applications.filter((app) =>
    activeTab === "pending"
      ? app.status === "pending"
      : app.status === "approved"
  );

  // Mock image data
  const mockDocumentImages = {
    aadhaar_front:
      "https://via.placeholder.com/400x250/3B82F6/FFFFFF?text=Aadhaar+Front",
    aadhaar_back:
      "https://via.placeholder.com/400x250/10B981/FFFFFF?text=Aadhaar+Back",
    pan_card: "https://via.placeholder.com/400x250/F59E0B/FFFFFF?text=PAN+Card",
    education_certificate:
      "https://via.placeholder.com/400x250/EF4444/FFFFFF?text=Education+Certificate",
    biometric_machine:
      "https://via.placeholder.com/400x250/8B5CF6/FFFFFF?text=Biometric+Machine",
    civil_score:
      "https://via.placeholder.com/400x250/06B6D4/FFFFFF?text=Civil+Score",
  };

  const documentLabels = {
    aadhaar_front: "Aadhaar Card Front",
    aadhaar_back: "Aadhaar Card Back",
    pan_card: "PAN Card",
    education_certificate: "Education Certificate",
    biometric_machine: "Biometric Machine Photo",
    civil_score: "Civil Score Screenshot",
  };

  // Debug information component
  const DebugInfo = () => (
    <div className="debug-info">
      <strong>Debug Info:</strong>
      API Base: {config.API_BASE} | Applications: {applications.length} | Real
      Data: {applications.filter((app) => !app.id.startsWith("mock-")).length} |
      Mock Data:{" "}
      {applications.filter((app) => app.id.startsWith("mock-")).length}
    </div>
  );

  if (loading) {
    return (
      <div className="kyc-loading">
        <div className="loading-spinner"></div>
        <p>Loading KYC Applications...</p>
        <DebugInfo />
      </div>
    );
  }

  return (
    <div className="kyc-review">
      {/* Header */}
      <header className="kyc-review-header">
        <div className="kyc-header-content">
          <h1>{config.APP_NAME} - KYC REVIEW PORTAL</h1>
          <div className="kyc-user-menu">
            <span>Welcome, Admin {kycUser?.name}</span>
            <button onClick={handleLogout} className="kyc-logout-btn">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Debug Info */}
      <DebugInfo />

      {/* Main Content */}
      <main className="kyc-review-main">
        {error && (
          <div className="kyc-error-banner">
            <div className="error-content">
              <span style={{ whiteSpace: "pre-line" }}>{error}</span>
              <div className="error-actions">
                <button
                  onClick={fetchKYCApplications}
                  className="kyc-retry-btn"
                >
                  Retry
                </button>
                {error.includes("connect to server") && (
                  <button
                    onClick={handleLogout}
                    className="kyc-logout-btn-small"
                  >
                    Re-login
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="kyc-review-container">
          {/* Applications List */}
          <div className="kyc-applications-section">
            <div className="kyc-tabs-container">
              <div className="kyc-tabs">
                <button
                  className={`kyc-tab ${
                    activeTab === "pending" ? "active" : ""
                  }`}
                  onClick={() => setActiveTab("pending")}
                >
                  Pending
                  <span className="tab-count">
                    {
                      applications.filter((app) => app.status === "pending")
                        .length
                    }
                  </span>
                </button>
                <button
                  className={`kyc-tab ${
                    activeTab === "approved" ? "active" : ""
                  }`}
                  onClick={() => setActiveTab("approved")}
                >
                  Approved
                  <span className="tab-count">
                    {
                      applications.filter((app) => app.status === "approved")
                        .length
                    }
                  </span>
                </button>
              </div>

              <button
                onClick={fetchKYCApplications}
                className="kyc-refresh-btn"
              >
                🔄 Refresh
              </button>
            </div>

            <h2>KYC Applications ({filteredApplications.length})</h2>
            <div className="kyc-applications-list">
              {filteredApplications.length === 0 ? (
                <div className="kyc-no-applications">
                  <p>No {activeTab} KYC applications found</p>
                  <p className="kyc-subtext">
                    {activeTab === "pending"
                      ? "New KYC applications will appear here when submitted from the dashboard."
                      : "Approved applications will appear here."}
                  </p>
                  <button
                    onClick={fetchKYCApplications}
                    className="kyc-retry-btn"
                  >
                    Check Again
                  </button>
                </div>
              ) : (
                filteredApplications.map((app) => (
                  <div
                    key={app.id}
                    className={`kyc-application-card ${app.status} ${
                      selectedApplication?.id === app.id ? "selected" : ""
                    }`}
                    onClick={() => fetchApplicationDetails(app.id)}
                  >
                    <div className="kyc-application-header">
                      <h3>
                        {app.personalInfo.firstName} {app.personalInfo.lastName}
                        {app.id.startsWith("mock-") && (
                          <span className="demo-badge">Demo</span>
                        )}
                      </h3>
                      <span className={`kyc-status-badge ${app.status}`}>
                        {app.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="kyc-application-details">
                      <p>
                        <strong>Email:</strong> {app.personalInfo.email}
                      </p>
                      <p>
                        <strong>Mobile:</strong> {app.personalInfo.mobileNumber}
                      </p>
                      <p>
                        <strong>Submitted:</strong>{" "}
                        {new Date(app.submittedAt).toLocaleDateString()}
                      </p>
                      {app.approvedAt && (
                        <p>
                          <strong>Approved:</strong>{" "}
                          {new Date(app.approvedAt).toLocaleDateString()}
                        </p>
                      )}
                      {app.user && (
                        <p>
                          <strong>User:</strong> {app.user.name}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Application Details */}
          {/* Application Details */}
          <div className="kyc-details-section">
            {selectedApplication ? (
              <div className="kyc-application-detail-view">
                <div className="kyc-detail-header">
                  <h2>Application Details - {selectedApplication.id}</h2>
                  {selectedApplication.status === "pending" && (
                    <button
                      onClick={() => handleApprove(selectedApplication.id)}
                      className="kyc-approve-btn"
                      disabled={approving}
                    >
                      {approving ? "Approving..." : "APPROVE KYC"}
                    </button>
                  )}
                </div>

                {/* Safe destructuring */}
                {(() => {
                  const personalInfo = selectedApplication?.personalInfo || {};
                  const documents = selectedApplication?.documents || [];

                  return (
                    <>
                      {/* Personal Information */}
                      <div className="kyc-detail-section">
                        <h3>Personal Information</h3>
                        <div className="kyc-detail-grid">
                          <div className="kyc-detail-item">
                            <label>First Name:</label>
                            <span>{personalInfo.firstName || "N/A"}</span>
                          </div>
                          <div className="kyc-detail-item">
                            <label>Middle Name:</label>
                            <span>{personalInfo.middleName || "N/A"}</span>
                          </div>
                          <div className="kyc-detail-item">
                            <label>Last Name:</label>
                            <span>{personalInfo.lastName || "N/A"}</span>
                          </div>
                          <div className="kyc-detail-item">
                            <label>Mobile Number:</label>
                            <span>{personalInfo.mobileNumber || "N/A"}</span>
                          </div>
                          <div className="kyc-detail-item">
                            <label>Alternate Number:</label>
                            <span>{personalInfo.alternateNumber || "N/A"}</span>
                          </div>
                          <div className="kyc-detail-item">
                            <label>Email:</label>
                            <span>{personalInfo.email || "N/A"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Uploaded Documents */}
                      <div className="kyc-detail-section">
                        <h3>Uploaded Documents</h3>
                        <div className="kyc-documents-grid">
                          {documents.length > 0 ? (
                            documents.map((doc) => {
                              const docLabel =
                                documentLabels[doc.documentType] ||
                                doc.file_name ||
                                "Document";
                              const docUrl =
                                doc.url ||
                                mockDocumentImages[doc.documentType] ||
                                PLACEHOLDER_IMG;

                              return (
                                <div
                                  key={doc.documentType}
                                  className="kyc-document-item"
                                >
                                  <label>{docLabel}</label>
                                  <div
                                    className="kyc-document-preview"
                                    onClick={() =>
                                      openImagePopup(docUrl, docLabel)
                                    }
                                  >
                                    <SafeImage
                                      src={docUrl}
                                      alt={docLabel}
                                      className="document-thumbnail"
                                    />
                                    <div className="document-overlay">
                                      <span className="view-text">
                                        Click to View
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p>No documents uploaded for this application.</p>
                          )}
                        </div>
                      </div>

                      {/* Application Status */}
                      <div className="kyc-detail-section">
                        <h3>Application Status</h3>
                        <div className="kyc-status-info">
                          <div className="kyc-status-item">
                            <label>Application ID:</label>
                            <span>{selectedApplication.id}</span>
                          </div>
                          <div className="kyc-status-item">
                            <label>Status:</label>
                            <span
                              className={`kyc-status-text ${selectedApplication.status}`}
                            >
                              {selectedApplication.status.toUpperCase()}
                            </span>
                          </div>
                          <div className="kyc-status-item">
                            <label>Submitted:</label>
                            <span>
                              {selectedApplication.submittedAt
                                ? new Date(
                                    selectedApplication.submittedAt
                                  ).toLocaleString()
                                : "N/A"}
                            </span>
                          </div>
                          {selectedApplication.approvedAt && (
                            <div className="kyc-status-item">
                              <label>Approved:</label>
                              <span>
                                {new Date(
                                  selectedApplication.approvedAt
                                ).toLocaleString()}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="kyc-no-selection">
                <p>Select a KYC application from the list to view details</p>
                <p className="kyc-subtext">
                  Click on any application card to view its complete information
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Image Popup Modal */}
      {selectedImage && (
        <div className="image-popup-overlay" onClick={closeImagePopup}>
          <div
            className="image-popup-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="popup-header">
              <h3>{selectedImage.name}</h3>
              <button className="popup-close-btn" onClick={closeImagePopup}>
                ×
              </button>
            </div>
            <div className="popup-image-container">
              <img
                src={selectedImage.url}
                alt={selectedImage.name}
                className="popup-image"
              />
            </div>
            <div className="popup-actions">
              <button
                className="popup-close-btn-secondary"
                onClick={closeImagePopup}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KYCReview;
