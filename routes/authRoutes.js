// pdam-backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { login, getAuthenticatedUser } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', login);
router.get('/user', protect, getAuthenticatedUser);

module.exports = router;