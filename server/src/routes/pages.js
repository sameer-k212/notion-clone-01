import { Router } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Page } from '../models/Page.js';
import { Image } from '../models/Image.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const isValidId = (val) => mongoose.Types.ObjectId.isValid(val);

function serializePageSummary(page) {
  return {
    id: page._id.toString(),
    title: page.title,
    icon: page.icon,
    parentId: page.parentId ? page.parentId.toString() : null,
    order: page.order ?? 0,
    isFavorite: !!page.isFavorite,
    isArchived: !!page.isArchived,
    archivedAt: page.archivedAt,
    updatedAt: page.updatedAt,
    createdAt: page.createdAt,
  };
}

function serializePageFull(page) {
  return {
    ...serializePageSummary(page),
    cover: page.cover,
    font: page.font || 'sans',
    smallText: !!page.smallText,
    fullWidth: !!page.fullWidth,
    blocks: page.blocks || [],
  };
}

function stripHtml(str = '') {
  return String(str).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

function collectSubtreeIds(rootId, allPages) {
  const childrenMap = new Map();
  for (const p of allPages) {
    const pid = p.parentId ? p.parentId.toString() : 'root';
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(p._id.toString());
  }
  const result = [];
  const stack = [rootId.toString()];
  const visited = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (visited.has(current)) continue;
    visited.add(current);
    result.push(current);
    const kids = childrenMap.get(current) || [];
    for (const k of kids) stack.push(k);
  }
  return result;
}

function extractImageIdsFromPage(page) {
  const ids = new Set();
  if (page.cover && page.cover.startsWith('/api/images/')) {
    const imgId = page.cover.replace('/api/images/', '').split('?')[0];
    if (isValidId(imgId)) ids.add(imgId);
  }
  for (const block of page.blocks || []) {
    if (block.imageId && isValidId(block.imageId)) {
      ids.add(block.imageId);
    }
  }
  return ids;
}

// List pages (active by default, or ?archived=true for Trash)
router.get('/', async (req, res, next) => {
  try {
    const archived = req.query.archived === 'true';
    const pages = await Page.find({
      owner: req.user._id,
      isArchived: archived,
    })
      .select('_id title icon parentId order isFavorite isArchived archivedAt createdAt updatedAt')
      .sort({ order: 1, createdAt: 1 })
      .lean();

    res.json({ pages: pages.map(serializePageSummary) });
  } catch (err) {
    next(err);
  }
});

// Search across page titles and block content
router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const pages = await Page.find({
      owner: req.user._id,
      isArchived: false,
    })
      .select('_id title icon parentId blocks updatedAt')
      .sort({ updatedAt: -1 })
      .lean();

    const results = [];
    for (const page of pages) {
      const titleClean = (page.title || 'Untitled').toLowerCase();
      if (!q) {
        results.push({
          id: page._id.toString(),
          title: page.title || 'Untitled',
          icon: page.icon,
          snippet: '',
          updatedAt: page.updatedAt,
        });
        continue;
      }

      const titleMatch = titleClean.includes(q);
      let snippet = '';
      for (const b of page.blocks || []) {
        const text = [
          stripHtml(b.content),
          stripHtml(b.toggleBody),
          stripHtml(b.caption),
          b.database?.title || '',
          ...(b.database?.rows || []).flatMap((r) =>
            Object.values(r.cells || {}).map((v) => (typeof v === 'string' ? v : ''))
          ),
        ]
          .filter(Boolean)
          .join(' ');
        const lower = text.toLowerCase();
        const idx = lower.indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 32);
          const end = Math.min(text.length, idx + q.length + 60);
          snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
          break;
        }
      }

      if (titleMatch || snippet) {
        results.push({
          id: page._id.toString(),
          title: page.title || 'Untitled',
          icon: page.icon,
          snippet,
          updatedAt: page.updatedAt,
        });
      }
    }

    res.json({ results: results.slice(0, 30) });
  } catch (err) {
    next(err);
  }
});

// Batch reorder / reparent pages from sidebar drag-and-drop
router.post('/reorder', async (req, res, next) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (items.length === 0) {
      return res.json({ ok: true });
    }

    const userPages = await Page.find({ owner: req.user._id, isArchived: false })
      .select('_id parentId')
      .lean();
    const validIds = new Set(userPages.map((p) => p._id.toString()));

    // Proposed parent map to prevent cycles
    const parentMap = new Map();
    for (const p of userPages) {
      parentMap.set(p._id.toString(), p.parentId ? p.parentId.toString() : null);
    }
    for (const item of items) {
      if (!item?.id || !validIds.has(item.id)) continue;
      const nextParent = item.parentId && validIds.has(item.parentId) ? item.parentId : null;
      parentMap.set(item.id, nextParent);
    }

    // Cycle check
    for (const id of validIds) {
      const seen = new Set();
      let cursor = id;
      while (cursor) {
        if (seen.has(cursor)) {
          return res.status(400).json({ error: 'Cannot move a page into one of its own sub-pages.' });
        }
        seen.add(cursor);
        cursor = parentMap.get(cursor) || null;
      }
    }

    const ops = items
      .filter((item) => item?.id && validIds.has(item.id))
      .map((item) => ({
        updateOne: {
          filter: { _id: item.id, owner: req.user._id },
          update: {
            $set: {
              parentId:
                item.parentId && validIds.has(item.parentId)
                  ? new mongoose.Types.ObjectId(item.parentId)
                  : null,
              order: Number.isFinite(item.order) ? item.order : 0,
            },
          },
        },
      }));

    if (ops.length > 0) {
      await Page.bulkWrite(ops);
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Get single page with full blocks
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }
    const page = await Page.findOne({ _id: req.params.id, owner: req.user._id }).lean();
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    res.json({ page: serializePageFull(page) });
  } catch (err) {
    next(err);
  }
});

// Create page
router.post('/', async (req, res, next) => {
  try {
    let parentId = null;
    if (req.body.parentId) {
      if (!isValidId(req.body.parentId)) {
        return res.status(400).json({ error: 'Invalid parentId' });
      }
      const parent = await Page.findOne({
        _id: req.body.parentId,
        owner: req.user._id,
        isArchived: false,
      }).select('_id');
      if (!parent) {
        return res.status(404).json({ error: 'Parent page not found' });
      }
      parentId = parent._id;
    }

    const lastSibling = await Page.findOne({
      owner: req.user._id,
      parentId,
      isArchived: false,
    })
      .sort({ order: -1 })
      .select('order')
      .lean();

    const defaultBlocks = Array.isArray(req.body.blocks)
      ? req.body.blocks
      : [
          {
            id: crypto.randomBytes(6).toString('hex'),
            type: 'text',
            content: '',
          },
        ];

    const page = await Page.create({
      owner: req.user._id,
      title: typeof req.body.title === 'string' ? req.body.title.slice(0, 300) : 'Untitled',
      icon: req.body.icon ?? null,
      cover: req.body.cover ?? null,
      parentId,
      order: lastSibling ? (lastSibling.order ?? 0) + 1 : 0,
      isFavorite: !!req.body.isFavorite,
      blocks: defaultBlocks,
    });

    res.status(201).json({ page: serializePageFull(page) });
  } catch (err) {
    next(err);
  }
});

// Update page
router.patch('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }

    const allowed = {};
    if (typeof req.body.title === 'string') allowed.title = req.body.title.slice(0, 300);
    if (req.body.icon !== undefined) allowed.icon = req.body.icon ? String(req.body.icon).slice(0, 16) : null;
    if (req.body.cover !== undefined) allowed.cover = req.body.cover ? String(req.body.cover).slice(0, 500) : null;
    if (typeof req.body.isFavorite === 'boolean') allowed.isFavorite = req.body.isFavorite;
    if (['sans', 'serif', 'mono'].includes(req.body.font)) allowed.font = req.body.font;
    if (typeof req.body.smallText === 'boolean') allowed.smallText = req.body.smallText;
    if (typeof req.body.fullWidth === 'boolean') allowed.fullWidth = req.body.fullWidth;
    if (Array.isArray(req.body.blocks)) {
      allowed.blocks = req.body.blocks.map((b) => ({
        id: String(b.id || crypto.randomBytes(6).toString('hex')),
        type: b.type || 'text',
        content: typeof b.content === 'string' ? b.content : '',
        checked: !!b.checked,
        isOpen: b.isOpen !== false,
        toggleBody: typeof b.toggleBody === 'string' ? b.toggleBody : '',
        language: typeof b.language === 'string' ? b.language : 'javascript',
        calloutIcon: typeof b.calloutIcon === 'string' ? b.calloutIcon.slice(0, 8) : '💡',
        calloutColor: typeof b.calloutColor === 'string' ? b.calloutColor : 'default',
        imageId: b.imageId ? String(b.imageId) : null,
        imageUrl: b.imageUrl ? String(b.imageUrl) : null,
        caption: typeof b.caption === 'string' ? b.caption.slice(0, 500) : '',
        width: Number.isFinite(Number(b.width)) ? Math.min(100, Math.max(20, Number(b.width))) : 100,
        align: ['left', 'center', 'right'].includes(b.align) ? b.align : 'center',
        indent: Number.isFinite(Number(b.indent)) ? Math.min(4, Math.max(0, Number(b.indent))) : 0,
        database: b.database || null,
      }));
    }

    const updated = await Page.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: allowed },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'Page not found' });
    }

    res.json({ page: serializePageFull(updated) });
  } catch (err) {
    next(err);
  }
});

// Duplicate page
router.post('/:id/duplicate', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }
    const source = await Page.findOne({ _id: req.params.id, owner: req.user._id }).lean();
    if (!source) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const clonedBlocks = (source.blocks || []).map((b) => ({
      ...b,
      id: crypto.randomBytes(6).toString('hex'),
    }));

    const copy = await Page.create({
      owner: req.user._id,
      title: `${source.title || 'Untitled'} (copy)`,
      icon: source.icon,
      cover: source.cover,
      parentId: source.parentId,
      order: (source.order ?? 0) + 0.5,
      font: source.font,
      smallText: source.smallText,
      fullWidth: source.fullWidth,
      blocks: clonedBlocks,
    });

    res.status(201).json({ page: serializePageFull(copy) });
  } catch (err) {
    next(err);
  }
});

// Move page and its descendants to Trash
router.post('/:id/archive', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }
    const allPages = await Page.find({ owner: req.user._id }).select('_id parentId').lean();
    const targetExists = allPages.some((p) => p._id.toString() === req.params.id);
    if (!targetExists) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const ids = collectSubtreeIds(req.params.id, allPages);
    await Page.updateMany(
      { _id: { $in: ids }, owner: req.user._id },
      { $set: { isArchived: true, archivedAt: new Date() } }
    );

    res.json({ ok: true, archivedIds: ids });
  } catch (err) {
    next(err);
  }
});

// Restore page and its descendants from Trash
router.post('/:id/restore', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }
    const allPages = await Page.find({ owner: req.user._id }).select('_id parentId isArchived').lean();
    const target = allPages.find((p) => p._id.toString() === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const ids = collectSubtreeIds(req.params.id, allPages);

    // If parent is still archived or missing, detach restored root to top-level
    let newParentId = target.parentId;
    if (target.parentId) {
      const parent = allPages.find((p) => p._id.toString() === target.parentId.toString());
      if (!parent || parent.isArchived) {
        newParentId = null;
      }
    }

    await Page.updateMany(
      { _id: { $in: ids }, owner: req.user._id },
      { $set: { isArchived: false, archivedAt: null } }
    );
    if (newParentId !== target.parentId) {
      await Page.updateOne(
        { _id: req.params.id, owner: req.user._id },
        { $set: { parentId: null } }
      );
    }

    res.json({ ok: true, restoredIds: ids });
  } catch (err) {
    next(err);
  }
});

// Permanently delete page, descendants, and unreferenced MongoDB images
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid page ID' });
    }

    const allPages = await Page.find({ owner: req.user._id })
      .select('_id parentId cover blocks')
      .lean();
    const targetExists = allPages.some((p) => p._id.toString() === req.params.id);
    if (!targetExists) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const deleteIds = collectSubtreeIds(req.params.id, allPages);
    const deleteSet = new Set(deleteIds);

    const candidateImageIds = new Set();
    const stillUsedImageIds = new Set();

    for (const p of allPages) {
      const imgs = extractImageIdsFromPage(p);
      if (deleteSet.has(p._id.toString())) {
        for (const img of imgs) candidateImageIds.add(img);
      } else {
        for (const img of imgs) stillUsedImageIds.add(img);
      }
    }

    const unusedImages = [...candidateImageIds].filter((imgId) => !stillUsedImageIds.has(imgId));

    await Page.deleteMany({ _id: { $in: deleteIds }, owner: req.user._id });
    if (unusedImages.length > 0) {
      await Image.deleteMany({ _id: { $in: unusedImages }, owner: req.user._id });
    }

    res.json({ ok: true, deletedIds: deleteIds, cleanedImages: unusedImages.length });
  } catch (err) {
    next(err);
  }
});

export default router;
