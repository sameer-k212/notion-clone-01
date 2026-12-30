import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { Image } from '../models/Image.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/avif',
]);

const MAX_BYTES = 10 * 1024 * 1024; // 10MB (safely below MongoDB's 16MB BSON document limit)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, GIF, WebP, BMP, or AVIF images are allowed.'));
    }
    cb(null, true);
  },
});

function detectImageMime(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif';
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'image/bmp';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand.startsWith('avi') || brand.startsWith('mif')) return 'image/avif';
  }
  return null;
}

// Upload an image directly into MongoDB Image collection (raw binary Buffer)
router.post('/', (req, res, next) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'Image must be 10 MB or smaller.' });
      }
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }

    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image file provided.' });
      }

      const detectedMime = detectImageMime(req.file.buffer);
      if (!detectedMime || !ALLOWED_TYPES.has(detectedMime)) {
        return res.status(400).json({ error: 'File content is not a supported image format.' });
      }

      const saved = await Image.create({
        owner: req.user._id,
        filename: String(req.file.originalname || 'image').slice(0, 255),
        contentType: detectedMime,
        size: req.file.size,
        data: req.file.buffer,
      });

      const id = saved._id.toString();
      res.status(201).json({
        image: {
          id,
          url: `/api/images/${id}`,
          filename: saved.filename,
          contentType: saved.contentType,
          size: saved.size,
          createdAt: saved.createdAt,
        },
      });
    } catch (saveErr) {
      next(saveErr);
    }
  });
});

// List user's uploaded images metadata (without binary buffer)
router.get('/', async (req, res, next) => {
  try {
    const images = await Image.find({ owner: req.user._id })
      .select('_id filename contentType size createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      images: images.map((img) => ({
        id: img._id.toString(),
        url: `/api/images/${img._id.toString()}`,
        filename: img.filename,
        contentType: img.contentType,
        size: img.size,
        createdAt: img.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Serve raw image binary from MongoDB (private to owner)
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid image ID' });
    }
    const image = await Image.findOne({
      _id: req.params.id,
      owner: req.user._id,
    }).lean();

    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    res.setHeader('Content-Type', image.contentType);
    res.setHeader('Content-Length', image.size);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.send(image.data.buffer ? Buffer.from(image.data.buffer) : image.data);
  } catch (err) {
    next(err);
  }
});

// Delete image from MongoDB
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid image ID' });
    }
    const deleted = await Image.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    }).select('_id');

    if (!deleted) {
      return res.status(404).json({ error: 'Image not found' });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
