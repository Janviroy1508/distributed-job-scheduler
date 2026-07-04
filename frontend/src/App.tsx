import { useState, useEffect } from 'react';
import { Login } from './pages/Login';
import { Layout } from './components/Layout';
import { Overview } from './pages/Overview';
import { Organizations } from './pages/Organizations';
import { Projects } from './pages/Projects';
import { Queues } from './pages/Queues';
import { Jobs } from './pages/Jobs';
import { Workers } from './pages/Workers';
import { DeadLetterQueue } from './pages/DeadLetterQueue';
import { Logs } from './pages/Logs';
import { Settings } from './pages/Settings';
import { logger } from './utils/logger';

function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [view, setView] = useState<string>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  // Check for existing session tokens at bootstrap
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const storedProjectId = localStorage.getItem('selectedProjectId');

    if (storedToken && storedUser) {
      logger.debug('[App] Found active session in local storage.');
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
    if (storedProjectId) {
      setSelectedProjectId(storedProjectId);
    }
  }, []);

  const handleLoginSuccess = (newToken: string, newUser: any) => {
    logger.info('[App] Successful login session registered.');
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = () => {
    logger.warn('[App] User logged out. Clearing sessions.');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('selectedProjectId');
    setToken(null);
    setUser(null);
    setSelectedProjectId('');
    setView('dashboard');
  };

  const handleProjectChange = (id: string) => {
    logger.info(`[App] Switching project workspace context to: ${id}`);
    localStorage.setItem('selectedProjectId', id);
    setSelectedProjectId(id);
  };

  // Render view templates dynamically inside sidebar container frames
  const renderContent = () => {
    switch (view) {
      case 'dashboard':
        return <Overview projectId={selectedProjectId} />;
      case 'organizations':
        return <Organizations user={user} />;
      case 'projects':
        return <Projects onProjectChange={handleProjectChange} selectedProjectId={selectedProjectId} />;
      case 'queues':
        return <Queues projectId={selectedProjectId} />;
      case 'jobs':
        return <Jobs projectId={selectedProjectId} />;
      case 'workers':
        return <Workers />;
      case 'dlq':
        return <DeadLetterQueue />;
      case 'logs':
        return <Logs projectId={selectedProjectId} />;
      case 'settings':
        return <Settings user={user} />;
      default:
        return <Overview projectId={selectedProjectId} />;
    }
  };

  // Enforce session check gates
  if (!token) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <Layout
      activeView={view}
      onViewChange={setView}
      user={user}
      onLogout={handleLogout}
      selectedProjectId={selectedProjectId}
      onProjectChange={handleProjectChange}
    >
      {renderContent()}
    </Layout>
  );
}

export default App;
