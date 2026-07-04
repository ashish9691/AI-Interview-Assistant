import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Upload from './pages/Upload';
import Interview from './pages/Interview';
import Result from './pages/Result';
import History from './pages/History';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ProtectedRoute from './components/ProtectedRoute';
import api from './api';
import { clearAuthSession, getAuthExpiredEventName, getStoredToken, getStoredUser } from './auth';

function App() {
  const [user, setUser] = useState(getStoredUser());
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(getStoredToken()));
  const token = getStoredToken();
  const isAuthenticated = Boolean(token && user);

  useEffect(() => {
    const handleAuthExpired = () => {
      clearAuthSession();
      setUser(null);
      setIsCheckingSession(false);
    };

    window.addEventListener(getAuthExpiredEventName(), handleAuthExpired);
    return () => {
      window.removeEventListener(getAuthExpiredEventName(), handleAuthExpired);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setIsCheckingSession(false);
      return;
    }

    let isActive = true;

    const validateSession = async () => {
      try {
        const response = await api.get('/auth/me');
        if (isActive) {
          setUser(response.data.user);
        }
      } catch (error) {
        if (isActive) {
          clearAuthSession();
          setUser(null);
        }
      } finally {
        if (isActive) {
          setIsCheckingSession(false);
        }
      }
    };

    validateSession();

    return () => {
      isActive = false;
    };
  }, [token]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      // Ignore API logout errors and clear local session anyway.
      console.error('Logout request failed:', error);
    } finally {
      clearAuthSession();
      setUser(null);
    }
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-gray-100 text-gray-900 flex items-center justify-center">
        <p className="text-sm text-gray-600">Checking your session...</p>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-gray-100 text-gray-900">
        <nav className="p-4 bg-white shadow-md">
          <div className="container mx-auto flex justify-between items-center">
            <Link to="/" className="text-xl font-bold text-blue-600">AI Interview Assistant</Link>
            <div className="flex items-center gap-3">
              {isAuthenticated ? (
                <>
                  <span className="text-sm text-gray-600">Hi, {user.name}</span>
                  <Link to="/history" className="text-sm text-blue-600 hover:underline">Previous Scores</Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-4 py-2 rounded-lg bg-gray-800 text-white text-sm hover:bg-gray-700"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="text-sm text-blue-600 hover:underline">Login</Link>
                  <Link
                    to="/register"
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
        <div className="container mx-auto p-4">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route
              path="/upload"
              element={(
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <Upload />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/interview"
              element={(
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <Interview />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/result"
              element={(
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <Result />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/history"
              element={(
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <History />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/login"
              element={isAuthenticated ? <Navigate to="/upload" replace /> : <Login onAuthSuccess={setUser} />}
            />
            <Route
              path="/register"
              element={isAuthenticated ? <Navigate to="/upload" replace /> : <Register onAuthSuccess={setUser} />}
            />
            <Route
              path="/forgot-password"
              element={isAuthenticated ? <Navigate to="/upload" replace /> : <ForgotPassword />}
            />
            <Route
              path="/reset-password"
              element={isAuthenticated ? <Navigate to="/upload" replace /> : <ResetPassword />}
            />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
