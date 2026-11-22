import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import OmniboxModal from './components/OmniboxModal';
import ToastContainer from './components/ToastContainer';

// Pages
import FeedPage from './pages/FeedPage';
import CareerHubPage from './pages/CareerHubPage';
import TrackerPage from './pages/TrackerPage';
import DirectoryPage from './pages/DirectoryPage';
import GroupsPage from './pages/GroupsPage';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import MessagesPage from './pages/MessagesPage';
import MentorshipPage from './pages/MentorshipPage';
import ResourcesPage from './pages/ResourcesPage';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';

export default function App() {
  const { user } = useAuth();
  const [currentPage, setCurrentPage] = useState('career'); // Start on Career Hub to highlight new centerpiece
  const [isOmniboxOpen, setIsOmniboxOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // If not authenticated, render split-screen AuthPage
  if (!user) {
    return (
      <>
        <AuthPage onAuthSuccess={() => setCurrentPage('career')} />
        <ToastContainer />
      </>
    );
  }

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'career':
        return <CareerHubPage onNavigateToTracker={() => setCurrentPage('tracker')} />;
      case 'feed':
        return <FeedPage />;
      case 'tracker':
        return <TrackerPage />;
      case 'directory':
        return <DirectoryPage />;
      case 'groups':
        return <GroupsPage />;
      case 'resumes':
        return <ResumeBuilderPage />;
      case 'messages':
        return <MessagesPage />;
      case 'mentorship':
        return <MentorshipPage />;
      case 'resources':
        return <ResourcesPage />;
      case 'admin':
        return <AdminPage />;
      case 'referrals':
        return <FeedPage />; // Referral posts are part of the feed
      case 'profile':
        return <DirectoryPage />;
      default:
        return <CareerHubPage onNavigateToTracker={() => setCurrentPage('tracker')} />;
    }
  };

  return (
    <div className="app-shell">
      {/* Sidebar Navigation */}
      <Sidebar
        currentPage={currentPage}
        onNavigate={(pageId) => {
          setCurrentPage(pageId);
          setIsMobileSidebarOpen(false);
        }}
      />

      {/* Main Content Area */}
      <div className="main-wrapper">
        <Navbar
          onOpenSearch={() => setIsOmniboxOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
          onNavigate={(pageId) => setCurrentPage(pageId)}
        />

        <main className="page-content">
          {renderCurrentPage()}
        </main>
      </div>

      {/* Global Omnibox Search Modal (Ctrl + K) */}
      <OmniboxModal
        isOpen={isOmniboxOpen}
        onClose={() => setIsOmniboxOpen(false)}
        onNavigate={(targetPage) => setCurrentPage(targetPage)}
      />

      {/* Notification Toasts */}
      <ToastContainer />
    </div>
  );
}
