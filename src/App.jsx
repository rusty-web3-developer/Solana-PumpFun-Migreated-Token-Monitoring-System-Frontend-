import './App.css'
import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import DevPage from './pages/DevPage'
import WalletPage from './pages/WalletPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/dev" element={<DevPage />} />
      <Route path="/wallet" element={<WalletPage />} />
    </Routes>
  )
}

export default App
