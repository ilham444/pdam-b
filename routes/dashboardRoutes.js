// pdam-backend/routes/dashboardRoutes.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware'); // Lindungi rute ini

// Rute ini akan diakses melalui GET /api/dashboard/stats
router.get('/stats', protect, dashboardController.getDashboardStats);

module.exports = router;