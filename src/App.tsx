import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import AgentWidget from './components/AgentWidget';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import { AuthProvider } from './lib/AuthContext';
import { LanguageProvider } from './lib/LanguageContext';
import { applySeoConfig } from './lib/seo';
import { loadStore } from './lib/store';
import HomePage from './pages/HomePage';

const UploadPage = lazy(() => import('./pages/UploadPage'));
const ConfirmPage = lazy(() => import('./pages/ConfirmPage'));
const ResultPage = lazy(() => import('./pages/ResultPage'));
const GuardianPage = lazy(() => import('./pages/GuardianPage'));
const BillsPage = lazy(() => import('./pages/BillsPage'));
const PlanPage = lazy(() => import('./pages/PlanPage'));
const SolarPage = lazy(() => import('./pages/SolarPage'));
const ComplaintsPage = lazy(() => import('./pages/ComplaintsPage'));
const InvitePage = lazy(() => import('./pages/InvitePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AskPage = lazy(() => import('./pages/AskPage'));
const SourcesPage = lazy(() => import('./pages/SourcesPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const HowToUsePage = lazy(() => import('./pages/HowToUsePage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const CalculatorsPage = lazy(() => import('./pages/CalculatorsPage'));
const AgentPage = lazy(() => import('./pages/AgentPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function RouteLoadingFallback() {
  return (
    <div className="bb-card" role="status">
      Loading…
    </div>
  );
}

export default function App() {
  useEffect(() => {
    applySeoConfig(loadStore().admin.seo);
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <div className="bb-app-shell">
          <Navbar />
          <main className="bb-main">
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/upload" element={<UploadPage />} />
                <Route path="/confirm" element={<ConfirmPage />} />
                <Route path="/result/:id" element={<ResultPage />} />
                <Route path="/r/:encoded" element={<ResultPage />} />
                <Route path="/guardian" element={<GuardianPage />} />
                <Route path="/bills" element={<BillsPage />} />
                <Route path="/plan" element={<PlanPage />} />
                <Route path="/plan/:billId" element={<PlanPage />} />
                <Route path="/solar" element={<SolarPage />} />
                <Route path="/complaints" element={<ComplaintsPage />} />
                <Route path="/invite" element={<InvitePage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/ask" element={<AskPage />} />
                <Route path="/sources" element={<SourcesPage />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/how-to-use" element={<HowToUsePage />} />
                <Route path="/tools" element={<ToolsPage />} />
                <Route path="/calculators" element={<CalculatorsPage />} />
                <Route path="/agent" element={<AgentPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <AgentWidget />
        </div>
      </AuthProvider>
    </LanguageProvider>
  );
}
