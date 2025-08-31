const express = require('express');
const router = express.Router();

// Pastikan path ke controller dan middleware sudah benar
const { createPegawai, getAllPegawai } = require('../controllers/authController'); 
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Rute untuk mendapatkan semua data pegawai
// Akan diakses melalui GET /api/admin/pegawai
router.get('/pegawai', protect, isAdmin, getAllPegawai);

// Rute untuk membuat akun pegawai baru
// Akan diakses melalui POST /api/admin/create-pegawai
router.post('/create-pegawai', protect, isAdmin, createPegawai);

module.exports = router;