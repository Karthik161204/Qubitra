import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import QuantumWorkbench from './pages/QuantumWorkbench'
import BitstreamExplorer from './pages/BitstreamExplorer'
import StatisticalLab from './pages/StatisticalLab'
import NoiseLab from './pages/NoiseLab'
import CorrectionCentre from './pages/CorrectionCentre'
import ExperimentHistory from './pages/ExperimentHistory'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Register from './pages/Register'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/workbench" element={<QuantumWorkbench />} />
                    <Route path="/bitstream" element={<BitstreamExplorer />} />
                    <Route path="/statistics" element={<StatisticalLab />} />
                    <Route path="/noise" element={<NoiseLab />} />
                    <Route path="/correction" element={<CorrectionCentre />} />
                    <Route path="/history" element={<ExperimentHistory />} />
                    <Route path="/reports" element={<Reports />} />
                    <Route
                      path="/settings"
                      element={
                        <ProtectedRoute disallowGuest>
                          <Settings />
                        </ProtectedRoute>
                      }
                    />
                  </Routes>
                </MainLayout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
