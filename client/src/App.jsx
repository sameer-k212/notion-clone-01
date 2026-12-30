import { useAuth } from './context/AuthContext';
import AuthPage from './components/AuthPage';
import Workspace from './components/Workspace';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Loading your workspace…</span>
      </div>
    );
  }

  return user ? <Workspace /> : <AuthPage />;
}
