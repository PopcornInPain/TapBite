import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { TapPage } from './pages/TapPage';

function TapRouteWrapper() {
  const [searchParams] = useSearchParams();
  const snackId = searchParams.get('snack') ?? '';
  return <TapPage key={snackId} />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tap" element={<TapRouteWrapper />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
