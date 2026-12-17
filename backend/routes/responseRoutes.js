const express = require('express');
const router = express.Router();
const { submitResponse, getFormResponses, deleteResponse } = require('../controllers/responseController');
const { protect } = require('../middleware/auth');

router.post('/', submitResponse);
router.get('/:formId', protect, getFormResponses);
router.delete('/:formId/:responseId', protect, deleteResponse);

module.exports = router;
