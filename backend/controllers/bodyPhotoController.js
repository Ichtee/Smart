const mongoose = require('mongoose');
const BodyPhoto = require('../models/BodyPhoto');
const { isValidDate } = require('../utils/dateRange');
const { isTooFarAhead } = require('../utils/bodyMetrics');

const MAX_NOTE = 1000;
// Only ImgBB links: the AI review downloads the image server-side, so arbitrary URLs would be an SSRF hole.
const IMGBB_RE = /^https:\/\/i\.ibb\.co\/[\w./-]{1,200}$/;

const validImage = (v) => typeof v === 'string' && IMGBB_RE.test(v) && !v.includes('..');

const serialize = (p) => ({ id: String(p._id), date: p.date, note: p.note, thumb: p.thumb, review: p.review });

// @desc    The caller's progress photos, newest first, without the full-size image
// @route   GET /api/body-photos
// @access  Private
const listPhotos = async (req, res) => {
  try {
    const photos = await BodyPhoto.find({ user: req.user._id }).select('-image').sort({ date: -1, createdAt: -1 }).lean();
    return res.status(200).json(photos.map(serialize));
  } catch (error) {
    console.error('Error listing body photos:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy ảnh tiến độ' });
  }
};

// @desc    One photo with its full-size image
// @route   GET /api/body-photos/:id
// @access  Private
const getPhoto = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Không tìm thấy ảnh' });
    const photo = await BodyPhoto.findOne({ _id: req.params.id, user: req.user._id }).lean();
    if (!photo) return res.status(404).json({ message: 'Không tìm thấy ảnh' });
    return res.status(200).json({ ...serialize(photo), image: photo.image });
  } catch (error) {
    console.error('Error fetching body photo:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lấy ảnh' });
  }
};

// @desc    Save a progress photo with an optional diary note
// @route   POST /api/body-photos
// @access  Private
const createPhoto = async (req, res) => {
  try {
    const { date, image, thumb, note = '' } = req.body;
    if (!isValidDate(date)) return res.status(400).json({ message: 'Ngày (date) phải có dạng YYYY-MM-DD hợp lệ' });
    if (isTooFarAhead(date)) return res.status(400).json({ message: 'Không thể lưu ảnh cho ngày trong tương lai' });
    if (!validImage(image) || !validImage(thumb)) {
      return res.status(400).json({ message: 'Ảnh phải là link ImgBB hợp lệ.' });
    }
    if (typeof note !== 'string' || note.length > MAX_NOTE) {
      return res.status(400).json({ message: `Ghi chú tối đa ${MAX_NOTE} ký tự.` });
    }
    const photo = await BodyPhoto.create({ user: req.user._id, date, image, thumb, note: note.trim() });
    return res.status(201).json(serialize(photo));
  } catch (error) {
    console.error('Error saving body photo:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi lưu ảnh' });
  }
};

// @desc    Delete one photo
// @route   DELETE /api/body-photos/:id
// @access  Private
const deletePhoto = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Không tìm thấy ảnh' });
    const { deletedCount } = await BodyPhoto.deleteOne({ _id: req.params.id, user: req.user._id });
    if (!deletedCount) return res.status(404).json({ message: 'Không tìm thấy ảnh' });
    return res.status(200).json({ message: 'Đã xóa ảnh' });
  } catch (error) {
    console.error('Error deleting body photo:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi xóa ảnh' });
  }
};

module.exports = { listPhotos, getPhoto, createPhoto, deletePhoto };
