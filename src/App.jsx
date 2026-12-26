import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { Layout } from './components/layout/Layout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { SearchPage } from './pages/SearchPage.jsx';
import { SpotDetailPage } from './pages/SpotDetailPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MyBookingsPage } from './pages/MyBookingsPage.jsx';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { HowItWorksPage } from './pages/HowItWorksPage.jsx';
import { FaqPage } from './pages/FaqPage.jsx';
import { ContactPage } from './pages/ContactPage.jsx';
import { TermsPage } from './pages/TermsPage.jsx';
import { PrivacyPage } from './pages/PrivacyPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<HomePage />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="spot/:id" element={<SpotDetailPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="bookings" element={<MyBookingsPage />} />
                <Route path="owner" element={<OwnerDashboardPage />} />
                <Route path="list-space" element={<Navigate to="/owner" replace />} />
                <Route path="admin" element={<AdminDashboardPage />} />
                <Route path="how-it-works" element={<HowItWorksPage />} />
                <Route path="faq" element={<FaqPage />} />
                <Route path="contact" element={<ContactPage />} />
                <Route path="terms" element={<TermsPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
