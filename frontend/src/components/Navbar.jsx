import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    function handleLogout() {
        logout();
        setMenuOpen(false);
        navigate('/');
    }

    const closeMenu = () => setMenuOpen(false);

    return (
        <header className="navbar shadow-xs">
            <div className="container navbar-inner max-w-6xl mx-auto px-5">
                <Link to="/" className="brand" onClick={closeMenu}>
                    <span className="brand-icon" aria-hidden="true">EP</span>
                    <span>EventPass</span>
                </Link>

                <button
                    type="button"
                    className="menu-toggle"
                    aria-label="Toggle navigation menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((prev) => !prev)}
                >
                    ☰
                </button>

                <nav className={`nav-links ${menuOpen ? 'open' : ''}`}>
                    <NavLink to="/" end onClick={closeMenu}>
                        Home
                    </NavLink>
                    <NavLink to="/events" onClick={closeMenu}>
                        Events
                    </NavLink>

                    {user && (
                        <NavLink to="/bookings" onClick={closeMenu}>
                            My Bookings
                        </NavLink>
                    )}

                    {user?.role === 'admin' && (
                        <NavLink to="/admin" onClick={closeMenu}>
                            Admin Dashboard
                        </NavLink>
                    )}

                    {!user ? (
                        <div className="nav-auth">
                            <NavLink to="/login" className="btn btn-ghost" onClick={closeMenu}>
                                Login
                            </NavLink>
                            <NavLink to="/register" className="btn btn-primary" onClick={closeMenu}>
                                Register
                            </NavLink>
                        </div>
                    ) : (
                        <div className="nav-auth">
                            <span className="user-pill">
                                {user.name}
                                {user.role === 'admin' && <span className="role-tag">Admin</span>}
                            </span>
                            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                                Logout
                            </button>
                        </div>
                    )}
                </nav>
            </div>
        </header>
    );
}
