import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { AppProvider, useApp } from './context/AppContext';
import { AdminOverviewPage } from './pages/AdminOverviewPage';
import { CheckpointExamPage } from './pages/CheckpointExamPage';
import { ClassEntryPage } from './pages/ClassEntryPage';
import { ClassProgressPage } from './pages/ClassProgressPage';
import { HomePage } from './pages/HomePage';
import { LevelsCurriculumPage } from './pages/LevelsCurriculumPage';
import { ReadingPracticePage } from './pages/ReadingPracticePage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';

function AppShell() {
  const { currentPage } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      <Header />
      {currentPage === 'home' && <HomePage />}
      {currentPage === 'class-entry' && <ClassEntryPage />}
      {currentPage === 'levels' && <LevelsCurriculumPage />}
      {currentPage === 'reading-practice' && <ReadingPracticePage />}
      {currentPage === 'checkpoint-exam' && <CheckpointExamPage />}
      {currentPage === 'class-progress' && <ClassProgressPage />}
      {currentPage === 'teacher-dashboard' && <TeacherDashboardPage />}
      {currentPage === 'admin-overview' && <AdminOverviewPage />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
