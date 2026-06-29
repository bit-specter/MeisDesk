import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { useAuth } from './lib/useAuth';
import { usePageTitle } from './lib/usePageTitle';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';

function LoadingScreen() {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-50 font-semibold text-slate-500">
      Loading workspace...
    </div>
  );
}

function RootRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return <Navigate to={user ? '/workspace' : '/login'} replace />;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/workspace" replace />;

  return children;
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  return children;
}

function NotFound() {
  usePageTitle('Page Not Found');

  return (
    <div className="flex h-screen items-center justify-center font-bold text-2xl text-slate-400">
      404 - Halaman Tidak Ditemukan
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route path="/login" element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          } />
          <Route path="/register" element={
            <GuestRoute>
              <Register />
            </GuestRoute>
          } />

          <Route path="/workspace" element={
            <ProtectedRoute>
              <Dashboard view="workspace" />
            </ProtectedRoute>
          } />
          <Route path="/clients" element={
            <ProtectedRoute>
              <Dashboard view="clients" />
            </ProtectedRoute>
          } />
          <Route path="/projects" element={
            <ProtectedRoute>
              <Dashboard view="projects" />
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={<Navigate to="/workspace" replace />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
