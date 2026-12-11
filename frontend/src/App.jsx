import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

function ProtectedRoute({ children, requireAdmin = false }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <div className="state-box">Checking session...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (requireAdmin && user.role !== 'admin') {
        return (
            <div className="panel state-box">
                <h2>Access Denied</h2>
                <p className="muted">You need administrator permissions to view this page.</p>
            </div>
        );
    }

    return children;
}

export default function App() {
    return (
        <AuthProvider>
            <div className="app-shell min-h-screen flex flex-col">
                <Navbar />
                <main className="container main-content max-w-6xl mx-auto px-5 flex-1">
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/events" element={<HomePage />} />
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />
                        <Route
                            path="/bookings"
                            element={
                                <ProtectedRoute>
                                    <MyBookingsPage />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/admin"
                            element={
                                <ProtectedRoute requireAdmin>
                                    <AdminDashboardPage />
                                </ProtectedRoute>
                            }
                        />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </main>
                <footer className="footer">
                    <div className="container footer-inner">
                        <span>EventPass — Event Ticket Booking System</span>
                        <span className="muted">Built with React, Express &amp; SQLite</span>
                    </div>
                </footer>
            </div>
        </AuthProvider>
    );
}
