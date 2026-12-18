import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { CreateVideoPage } from './pages/CreateVideoPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExportHistoryPage } from './pages/ExportHistoryPage';
import { MediaLibraryPage } from './pages/MediaLibraryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { VoiceStudioPage } from './pages/VoiceStudioPage';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="create" element={<CreateVideoPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="voice-studio" element={<VoiceStudioPage />} />
          <Route path="media-library" element={<MediaLibraryPage />} />
          <Route path="export-history" element={<ExportHistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
