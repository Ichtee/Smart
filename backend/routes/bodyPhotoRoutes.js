const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { listPhotos, getPhoto, createPhoto, deletePhoto } = require('../controllers/bodyPhotoController');

router.use(protect);

router.route('/').get(listPhotos).post(createPhoto);
router.route('/:id').get(getPhoto).delete(deletePhoto);

module.exports = router;
