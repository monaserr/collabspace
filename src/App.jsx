import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { getToken } from './api/client';

import TopNav from './components/TopNav';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Tasks from './pages/Tasks';
import Chats from './pages/Chats';
import Meetings from './pages/Meetings';
import MeetingRoom from './pages/MeetingRoom';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import { FilesPage } from './pages/Stubs';
import AskAi from './pages/AskAi';
import Profile from './pages/Profile';
import { SignIn, SignUp } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import { ToastHost } from './components/Toast';

// Entry model: the app needs a signed-in session. Without a token every
// page redirects to Sign In. There is no sample-data mode.
const hasAccess = () => !!getToken();

function Shell() {
  const { pathname } = useLocation();
  const bare = pathname === '/signin' || pathname === '/signup';
  if (!bare && !hasAccess()) return <Navigate to="/signin" replace />;
  return (
    <>
      {!bare && <TopNav />}
      <ToastHost />
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:id/*" element={<ProjectDetail />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/chats" element={<Chats />} />
        <Route path="/meetings" element={<Meetings />} />
        <Route path="/meetings/:id" element={<MeetingRoom />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/ask-ai" element={<AskAi />} />
        <Route path="/files" element={<FilesPage />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
