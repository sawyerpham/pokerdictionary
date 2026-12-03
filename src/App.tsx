import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { NavBar } from './components/NavBar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { TablePage } from './pages/TablePage';
import { GuidesPage } from './pages/GuidesPage';
import { ChipsPage } from './pages/ChipsPage';
import { EvaluatorPage } from './pages/EvaluatorPage';
import { StudyPage } from './pages/StudyPage';
import { SignInPage } from './pages/SignInPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { AdminPage } from './pages/AdminPage';
import { AboutPage } from './pages/AboutPage';
import { FriendPage } from './pages/FriendPage';
import { GuideEditorPage } from './pages/GuideEditorPage';
import { GuideManagePage } from './pages/GuideManagePage';
import { loadGuideLayout } from './guides/catalog';

loadGuideLayout();

function DeepDiveRedirect() {
  return <Navigate to={`/guides/${useParams().slug}`} replace />;
}

function App() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--bg-main)] text-[var(--text-primary)]">
      <NavBar />
      {/* At least a screen tall, so the footer starts out of sight. */}
      <div className="flex min-h-dvh flex-col">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/table" element={<TablePage />} />
        <Route path="/play/friend" element={<FriendPage />} />
        <Route path="/play/friend/:id" element={<FriendPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/guides/:slug" element={<GuidesPage />} />
          <Route path="/guides/:slug/edit" element={<GuideEditorPage />} />
          {/* Deep dives used to have their own page. */}
          <Route path="/deep-dives" element={<Navigate to="/guides/art-of-bluffing" replace />} />
          <Route path="/deep-dives/:slug" element={<DeepDiveRedirect />} />
          <Route path="/evaluator" element={<EvaluatorPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/study/:tool" element={<StudyPage />} />
          <Route path="/chips" element={<ChipsPage />} />
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/guides" element={<GuideManagePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

export default App;
