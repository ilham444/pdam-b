// pdam-backend/server.js

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// --- Kelompokkan semua import route di sini ---
const pelangganRoutes = require('./routes/pelangganRoutes');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const adminRoutes = require('./routes/adminRoutes'); // <-- Cukup satu kali di sini

const app = express();
const PORT = process.env.PORT || 5000;

// --- Kelompokkan semua Middleware ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Menyajikan file statis dari folder 'uploads' agar bisa diakses dari browser
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('Created uploads directory:', uploadsDir);
}
app.use('/uploads', express.static(uploadsDir));


// --- Kelompokkan semua pendaftaran Routes ---
app.use('/api/pelanggan', pelangganRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes); // <-- Pindahkan ke sini agar rapi

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});