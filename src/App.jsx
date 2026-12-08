import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Faculties from './pages/Faculties';
import FacultyDetails from './pages/FacultyDetails';
import DepartmentDetails from './pages/DepartmentDetails';
import SemesterDetails from './pages/SemesterDetails';
import GeneralResources from './pages/GeneralResources';
import ResearchPapers from './pages/ResearchPapers';
import ResearchPaperDetails from './pages/ResearchPaperDetails';
import Routines from './pages/Routines';
import Announcements from './pages/Announcements';
import Upload from './pages/Upload';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import ResourceDetails from './pages/ResourceDetails';
import Profile from './pages/Profile';
import Queries from './pages/Queries';
import QuestionDetails from './pages/QuestionDetails';
import Library from './pages/Library';
import Dashboard from './pages/Dashboard';
import Notifications from './pages/Notifications';
import Leaderboard from './pages/Leaderboard';
import AdminDashboard from './pages/AdminDashboard';

function ProtectedRoute({ children }) {
  const { user, checkingAuth } = useAuth();
  if (checkingAuth) {
    return (
      <div className="modern-loading" style={{ margin: '60px auto', maxWidth: '400px' }}>
        <div className="loading-spinner"></div>
        <p>Checking authentication...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, isAdmin, checkingAuth } = useAuth();
  if (checkingAuth) {
    return (
      <div className="modern-loading" style={{ margin: '60px auto', maxWidth: '400px' }}>
        <div className="loading-spinner"></div>
        <p>Verifying administrator session...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>403 — Admin Access Denied</h2>
          <p>Only authorized administrators can access URH Admin routes.</p>
        </div>
      </div>
    );
  }
  return children;
}

function AppRoutes() {
  const { checkingAuth } = useAuth();

  if (checkingAuth) {
    return (
      <div className="modern-loading" style={{ margin: '80px auto', maxWidth: '400px' }}>
        <div className="loading-spinner"></div>
        <p>Loading University Resource Hub (URH)...</p>
      </div>
    );
  }

  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />

        {/* Academic Hierarchy (Faculty -> Department -> Year -> Semester -> Resources) */}
        <Route path="/faculties" element={<Faculties />} />
        <Route path="/faculties/:facultyId" element={<FacultyDetails />} />
        <Route path="/faculties/:facultyId/:departmentId" element={<DepartmentDetails />} />
        <Route path="/departments/:departmentId" element={<DepartmentDetails />} />
        <Route path="/faculties/:facultyId/:departmentId/:yearId" element={<SemesterDetails />} />
        <Route path="/faculties/:facultyId/:departmentId/:yearId/:semesterId" element={<SemesterDetails />} />

        {/* General Resources & Research Papers */}
        <Route path="/general-resources" element={<GeneralResources />} />
        <Route path="/general-resources/:topicId" element={<GeneralResources />} />
        <Route path="/research-papers" element={<ResearchPapers />} />
        <Route path="/research-papers/:paperId" element={<ResearchPaperDetails />} />

        {/* Routines, Announcements, Q&A, Leaderboard */}
        <Route path="/routines" element={<Routines />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/queries" element={<Queries />} />
        <Route path="/queries/:questionId" element={<QuestionDetails />} />
        <Route path="/leaderboard" element={<Leaderboard />} />

        {/* Auth & Resource Details */}
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/resource/:id" element={<ResourceDetails />} />
        <Route path="/resources/:id" element={<ResourceDetails />} />

        {/* Protected Student Workspace */}
        <Route path="/upload" element={<ProtectedRoute><Upload /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute><Library /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/profile/:userId" element={<Profile />} />

        {/* Single-Admin Routes */}
        <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="/admin/:section" element={<AdminRoute><AdminDashboard /></AdminRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
