import React, { useRef, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/NavBar/NavBar';
import './App.css';
import MainPage from './components/MainPage/MainPage'; // Assuming MainPage is now a component
import InboxPage from './components/InboxPage/InboxPage';
import ProjectPage from './components/ProjectPage/ProjectPage';
import ConnectPage from './components/ConnectPage/ConnectPage';
import ArchivePage from './components/ArchivePage/ArchivePage';

const App = () => {
  const [isNavbarOpen, setIsNavbarOpen] = useState(false);
  const navBarRef = useRef(null);
  const mainPageRef = useRef(null);

  const closeNavBar = () => setIsNavbarOpen(false);

  // Handle outside clicks
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (navBarRef.current && !navBarRef.current.contains(event.target)) {
        closeNavBar();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<MainPage ref={mainPageRef} />} />
          <Route path="/c/:linkId" element={<MainPage ref={mainPageRef} />} />
          <Route path="/exclusive" element={<Navigate to="/" replace />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/projects/:slug" element={<ProjectPage />} />
          <Route path="/connect" element={<ConnectPage />} />
          <Route path="/archive" element={<ArchivePage />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;
