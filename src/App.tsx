import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { AutoShieldProvider } from './context/AutoShieldContext';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { AutoShieldPage } from './pages/AutoShieldPage';
import { AwarenessPage } from './pages/AwarenessPage';
import { ContactPage } from './pages/ContactPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { LandingPage } from './pages/LandingPage';
import { MessageScannerPage } from './pages/MessageScannerPage';
import { NewsScannerPage } from './pages/NewsScannerPage';
import { ResultPage } from './pages/ResultPage';
import { ShareTargetPage } from './pages/ShareTargetPage';
import { UrlScannerPage } from './pages/UrlScannerPage';

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <AutoShieldProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/shield" element={<AutoShieldPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/share-target" element={<ShareTargetPage />} />
                <Route path="/scan/message" element={<MessageScannerPage />} />
                <Route path="/scan/url" element={<UrlScannerPage />} />
                <Route path="/scan/news" element={<NewsScannerPage />} />
                <Route path="/results" element={<ResultPage />} />
                <Route path="/results/:id" element={<ResultPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/awareness" element={<AwarenessPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AutoShieldProvider>
      </AuthProvider>
    </AppProvider>
  );
}
