# Noted — Full-Stack Notion Clone (React + Node.js + MongoDB)

A full-stack Notion-style note-taking workspace where **all text, databases, user settings, and uploaded images are stored directly in MongoDB**.

## Features

- **Multi-user Auth**: Signup/Login with bcrypt password hashing, JWT (HttpOnly cookie + Bearer fallback), private workspaces, and auto-seeded starter notes.
- **MongoDB Binary Image Storage**: Images are stored as raw binary `Buffer` documents in the MongoDB `images` collection (max 10 MB, MIME + magic-byte validated, served securely via `GET /api/images/:id`).
- **Drag-and-Drop Images**:
  - Drag & drop image files from desktop onto the page canvas, onto any block, or onto an image block.
  - Paste screenshots directly with `Cmd/Ctrl + V`.
  - Resize images with left/right drag handles, add captions, align left/center/right, full-width toggle, replace, download, and fullscreen lightbox preview.
- **Block-Based Editor**:
  - `/` slash command palette with keyboard navigation.
  - Markdown shortcuts (`# `, `## `, `### `, `- `, `* `, `1. `, `[] `, `> `, `>> `, `!! `, `---`, ```` ``` ````).
  - Floating inline formatting toolbar (Bold, Italic, Underline, Strikethrough, Inline Code, Link).
  - Left `⋮⋮` drag handle to reorder blocks or open block menu (Duplicate, Move, Delete, Turn into).
- **Embedded Table & Kanban Database Blocks**:
  - Add/rename/delete columns (Text, Select tag, Checkbox, Date) and rows.
  - Drag-and-drop Kanban cards across status columns.
  - Switch seamlessly between **Table** and **Board (Kanban)** views.
- **Workspace Navigation**:
  - Nested sub-pages in a resizable sidebar with drag-and-drop reordering and nesting.
  - Favorites section, Trash with Restore & Permanent Delete (automatically cleans up unreferenced MongoDB images).
  - Global quick search (`Cmd/Ctrl + K`) across titles and block content.
  - Light / Dark mode persisted to MongoDB, page font/width/small-text controls, and Markdown export.

## Project Structure

- `server/` — Express API + Mongoose models (`User`, `Page`, `Image`)
- `client/` — React + Vite frontend

## Environment Variables (`server/.env`)

See `server/.env.example`:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/
DB_NAME=notion_clone
JWT_SECRET=your-long-random-secret
PORT=5001
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

> **Security tip**: Never commit `server/.env` to Git (it is already listed in `.gitignore`). If you ever share a connection string in chat, rotate the database user password afterward.

## Running Locally

```bash
npm run install:all
npm run dev
```

- Web app: `http://localhost:5173`
- API server: `http://localhost:5001` (`GET /api/health`)

## Production Build

```bash
npm run build
npm start
```
The Express server automatically serves `client/dist` when present.
