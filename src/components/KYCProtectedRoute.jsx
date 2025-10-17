import React from "react";
import { Navigate } from "react-router-dom";
import { useKYCAuth } from "../contexts/KYCAuthContext";

const KYCProtectedRoute = ({ children }) => {
  const { kycUser } = useKYCAuth();
  return kycUser ? children : <Navigate to="/kyc-login" />;
};

export default KYCProtectedRoute;
