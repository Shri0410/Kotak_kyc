import React, { createContext, useState, useContext, useEffect } from "react";

const KYCAuthContext = createContext();

export function useKYCAuth() {
  return useContext(KYCAuthContext);
}

export function KYCAuthProvider({ children }) {
  const [kycUser, setKycUser] = useState(null);
  const [kycLoading, setKycLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("kyc_token");
    const userData = localStorage.getItem("kyc_user");

    if (token && userData) {
      setKycUser(JSON.parse(userData));
    }
    setKycLoading(false);
  }, []);

  const kycLogin = (userData, token) => {
    setKycUser(userData);
    localStorage.setItem("kyc_token", token);
    localStorage.setItem("kyc_user", JSON.stringify(userData));
  };

  const kycLogout = () => {
    setKycUser(null);
    localStorage.removeItem("kyc_token");
    localStorage.removeItem("kyc_user");
  };

  const value = {
    kycUser,
    kycLogin,
    kycLogout,
    kycLoading,
  };

  return (
    <KYCAuthContext.Provider value={value}>
      {!kycLoading && children}
    </KYCAuthContext.Provider>
  );
}
