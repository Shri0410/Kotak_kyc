import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { KYCAuthProvider, useKYCAuth } from "./contexts/KYCAuthContext";
import Login from "./components/Login";
import Register from "./components/Register";
import Dashboard from "./components/Dashboard";
import ForgotPassword from "./components/ForgotPassword";
import ResetPassword from "./components/ResetPassword";
import KYCLogin from "./components/KYCLogin";
import KYCReview from "./components/KYCReview";
import KYCProtectedRoute from "./components/KYCProtectedRoute";
import "./App.css";

// Regular user protected route
function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
}

function App() {
  return (
    <AuthProvider>
      <KYCAuthProvider>
        <Router>
          <div className="App">
            <Routes>
              {/* Regular User Routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              {/* KYC Admin Routes */}
              <Route path="/kyc-login" element={<KYCLogin />} />
              <Route
                path="*"
                element={
                  <KYCProtectedRoute>
                    <KYCReview />
                  </KYCProtectedRoute>
                }
              />

              {/* Default Routes */}
              <Route path="/dashboard" element={<Navigate to="/dashboard" />} />
              <Route path="/dashboard" element={<Navigate to="/dashboard" />} />
            </Routes>
          </div>
        </Router>
      </KYCAuthProvider>
    </AuthProvider>
  );
}

export default App;
