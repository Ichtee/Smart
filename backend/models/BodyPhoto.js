const mongoose = require('mongoose');

// A progress photo with an optional diary note and the AI's review of it.
const bodyPhotoSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  note: { type: String, default: '', maxlength: 1000 },
  image: { type: String, required: true }, // ImgBB link (resized to <= 1024px before upload)
  thumb: { type: String, required: true }, // ImgBB thumbnail link for the list
  review: { type: String, default: '' },
}, { timestamps: true });

bodyPhotoSchema.index({ user: 1, date: -1, createdAt: -1 });

module.exports = mongoose.model('BodyPhoto', bodyPhotoSchema);
