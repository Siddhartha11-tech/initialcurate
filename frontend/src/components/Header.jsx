import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Header({ rightAction }) {
  const { user } = useAuth();

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="Curate home">
        CURATE
      </Link>
      <nav className="site-nav" aria-label="Primary">
        <Link to="/" className="hide-sm">
          Browse
        </Link>
        {rightAction ? (
          rightAction
        ) : user ? (
          <span>
            Signed in as <strong>{user.fullName}</strong>
          </span>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register?role=vendor">Become a vendor</Link>
          </>
        )}
      </nav>
    </header>
  );
}
