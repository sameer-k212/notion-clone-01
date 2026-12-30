import mongoose from 'mongoose';

const blockSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'text',
        'h1',
        'h2',
        'h3',
        'bullet',
        'numbered',
        'todo',
        'toggle',
        'quote',
        'callout',
        'code',
        'divider',
        'image',
        'database',
      ],
      default: 'text',
    },
    content: { type: String, default: '' },
    checked: { type: Boolean, default: false },
    isOpen: { type: Boolean, default: true },
    toggleBody: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
    calloutIcon: { type: String, default: '💡' },
    calloutColor: { type: String, default: 'default' },
    imageId: { type: String, default: null },
    imageUrl: { type: String, default: null },
    caption: { type: String, default: '' },
    width: { type: Number, default: 100 },
    align: {
      type: String,
      enum: ['left', 'center', 'right'],
      default: 'center',
    },
    indent: { type: Number, default: 0, min: 0, max: 4 },
    database: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const pageSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Untitled',
      maxlength: 300,
    },
    icon: {
      type: String,
      default: null,
      maxlength: 16,
    },
    cover: {
      type: String,
      default: null,
      maxlength: 500,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Page',
      default: null,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    font: {
      type: String,
      enum: ['sans', 'serif', 'mono'],
      default: 'sans',
    },
    smallText: {
      type: Boolean,
      default: false,
    },
    fullWidth: {
      type: Boolean,
      default: false,
    },
    blocks: {
      type: [blockSchema],
      default: [],
    },
  },
  { timestamps: true }
);

pageSchema.index({ owner: 1, isArchived: 1, parentId: 1, order: 1 });
pageSchema.index({ owner: 1, updatedAt: -1 });

export const Page = mongoose.model('Page', pageSchema);
