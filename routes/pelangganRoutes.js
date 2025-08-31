// pdam-backend/routes/pelangganRoutes.js
const express = require('express');
const router = express.Router();
const pelangganController = require('../controllers/pelangganController');
const upload = require('../uploadConfig');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/')
    .post(upload.single('foto_rumah'), pelangganController.createPelanggan)
    .get(pelangganController.getAllPelanggan);

// ⚠️ taruh /search sebelum /:id supaya gak bentrok
router.get('/search', pelangganController.getPelangganByIdPelanggan);

router.route('/:id')
    .get(pelangganController.getPelangganById)
    .put(upload.single('foto_rumah'), pelangganController.updatePelanggan)
    .delete(pelangganController.deletePelanggan);

module.exports = router;
