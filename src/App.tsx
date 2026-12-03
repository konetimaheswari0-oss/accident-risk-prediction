import { useState } from 'react';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { HotspotsPage } from './pages/HotspotsPage';
import { MapPage } from './pages/MapPage';
import { PredictPage } from './pages/PredictPage';
import { ResultPage } from './pages/ResultPage';
import { AppPage, PredictionRecord, SelectedLocationTransfer } from './types';

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [predictLocation, setPredictLocation] = useState<SelectedLocationTransfer | null>(null);
  const [mapFocusLocation, setMapFocusLocation] = useState<SelectedLocationTransfer | null>(null);
  const [activeResult, setActiveResult] = useState<PredictionRecord | null>(null);

  const handlePredictAtLocation = (loc: SelectedLocationTransfer) => {
    setPredictLocation(loc);
    setCurrentPage('predict');
  };

  const handleViewOnMap = (loc: SelectedLocationTransfer) => {
    setMapFocusLocation(loc);
    setCurrentPage('map');
  };

  const handlePredictionCreated = (record: PredictionRecord) => {
    setActiveResult(record);
    setCurrentPage('result');
  };

  const handleViewPrediction = (record: PredictionRecord) => {
    setActiveResult(record);
    setCurrentPage('result');
  };

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
      {currentPage === 'home' && <HomePage onNavigate={setCurrentPage} />}
      {currentPage === 'dashboard' && (
        <DashboardPage
          onNavigate={setCurrentPage}
          onViewPrediction={handleViewPrediction}
        />
      )}
      {currentPage === 'predict' && (
        <PredictPage
          initialLocation={predictLocation}
          onPredictionCreated={handlePredictionCreated}
        />
      )}
      {currentPage === 'map' && (
        <MapPage
          focusLocation={mapFocusLocation}
          onPredictAtLocation={handlePredictAtLocation}
        />
      )}
      {currentPage === 'hotspots' && (
        <HotspotsPage
          onViewOnMap={handleViewOnMap}
          onPredictAtLocation={handlePredictAtLocation}
        />
      )}
      {currentPage === 'result' && (
        <ResultPage
          record={activeResult}
          onNavigate={setCurrentPage}
          onViewOnMap={handleViewOnMap}
        />
      )}
      {currentPage === 'history' && (
        <HistoryPage
          onViewPrediction={handleViewPrediction}
          onNavigate={setCurrentPage}
        />
      )}
      {currentPage === 'about' && <AboutPage />}
    </Layout>
  );
}
