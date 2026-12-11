const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticateAdmin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateAdmin, requireRole('admin'));

router.get('/', dashboardController.getDashboardSummary);

module.exports = router;

