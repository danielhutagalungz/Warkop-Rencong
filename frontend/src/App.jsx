import { Routes, Route } from "react-router-dom";
import CustomerPage from "./pages/CustomerPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import QRPage from "./pages/QRPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CustomerPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/qr" element={<QRPage />} />
    </Routes>
  );
}