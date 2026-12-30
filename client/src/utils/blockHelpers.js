export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createDatabaseData(view = 'table') {
  return {
    title: view === 'kanban' ? 'Kanban Board' : 'Database Table',
    view,
    statusColumnId: 'col_status',
    columns: [
      { id: 'col_title', name: 'Name', type: 'text' },
      {
        id: 'col_status',
        name: 'Status',
        type: 'select',
        options: ['To Do', 'In Progress', 'Done'],
      },
      {
        id: 'col_tag',
        name: 'Priority',
        type: 'select',
        options: ['Low', 'Medium', 'High'],
      },
      { id: 'col_done', name: 'Done', type: 'checkbox' },
    ],
    rows: [
      {
        id: uid(),
        cells: {
          col_title: 'First item',
          col_status: 'To Do',
          col_tag: 'Medium',
          col_done: false,
        },
      },
      {
        id: uid(),
        cells: {
          col_title: 'Second item',
          col_status: 'In Progress',
          col_tag: 'High',
          col_done: false,
        },
      },
    ],
  };
}

export function createBlock(type = 'text', overrides = {}) {
  const base = {
    id: uid(),
    type,
    content: '',
    checked: false,
    isOpen: true,
    toggleBody: '',
    language: 'javascript',
    calloutIcon: '💡',
    calloutColor: 'default',
    imageId: null,
    imageUrl: null,
    caption: '',
    width: 80,
    align: 'center',
    indent: 0,
    database: null,
  };

  if (type === 'table') {
    return { ...base, type: 'database', database: createDatabaseData('table'), ...overrides };
  }
  if (type === 'kanban') {
    return { ...base, type: 'database', database: createDatabaseData('kanban'), ...overrides };
  }
  return { ...base, ...overrides };
}

export const SLASH_ITEMS = [
  {
    id: 'text',
    group: 'Basic blocks',
    title: 'Text',
    desc: 'Start writing with plain text',
    icon: 'T',
    keywords: ['text', 'paragraph', 'p'],
  },
  {
    id: 'h1',
    group: 'Basic blocks',
    title: 'Heading 1',
    desc: 'Big section heading',
    icon: 'H1',
    keywords: ['h1', 'heading', 'title', 'big'],
  },
  {
    id: 'h2',
    group: 'Basic blocks',
    title: 'Heading 2',
    desc: 'Medium section heading',
    icon: 'H2',
    keywords: ['h2', 'heading', 'subtitle'],
  },
  {
    id: 'h3',
    group: 'Basic blocks',
    title: 'Heading 3',
    desc: 'Small section heading',
    icon: 'H3',
    keywords: ['h3', 'heading', 'small'],
  },
  {
    id: 'bullet',
    group: 'Lists',
    title: 'Bulleted list',
    desc: 'Create a simple bullet list',
    icon: '•',
    keywords: ['bullet', 'list', 'ul'],
  },
  {
    id: 'numbered',
    group: 'Lists',
    title: 'Numbered list',
    desc: 'Create a numbered list',
    icon: '1.',
    keywords: ['number', 'ordered', 'list', 'ol'],
  },
  {
    id: 'todo',
    group: 'Lists',
    title: 'To-do list',
    desc: 'Track tasks with checkboxes',
    icon: '☑',
    keywords: ['todo', 'task', 'check', 'checkbox'],
  },
  {
    id: 'toggle',
    group: 'Lists',
    title: 'Toggle list',
    desc: 'Collapsible section for details',
    icon: '▸',
    keywords: ['toggle', 'collapse', 'accordion', 'details'],
  },
  {
    id: 'quote',
    group: 'Format',
    title: 'Quote',
    desc: 'Capture a quote or excerpt',
    icon: '❝',
    keywords: ['quote', 'blockquote'],
  },
  {
    id: 'callout',
    group: 'Format',
    title: 'Callout',
    desc: 'Make writing stand out',
    icon: '💡',
    keywords: ['callout', 'note', 'tip', 'highlight'],
  },
  {
    id: 'code',
    group: 'Format',
    title: 'Code',
    desc: 'Capture a code snippet',
    icon: '</>',
    keywords: ['code', 'snippet', 'pre'],
  },
  {
    id: 'divider',
    group: 'Format',
    title: 'Divider',
    desc: 'Visually divide blocks',
    icon: '—',
    keywords: ['divider', 'line', 'hr', 'separator'],
  },
  {
    id: 'image',
    group: 'Media & Database',
    title: 'Image',
    desc: 'Upload, drag & drop, or paste (saved in MongoDB)',
    icon: '🖼',
    keywords: ['image', 'img', 'photo', 'picture', 'upload'],
  },
  {
    id: 'table',
    group: 'Media & Database',
    title: 'Table database',
    desc: 'Structured rows and columns',
    icon: '⊞',
    keywords: ['table', 'database', 'grid', 'spreadsheet'],
  },
  {
    id: 'kanban',
    group: 'Media & Database',
    title: 'Kanban board',
    desc: 'Drag-and-drop status columns',
    icon: '▤',
    keywords: ['kanban', 'board', 'cards', 'columns'],
  },
  {
    id: 'subpage',
    group: 'Media & Database',
    title: 'Sub-page',
    desc: 'Create a linked page inside this page',
    icon: '📄',
    keywords: ['page', 'subpage', 'link', 'nested', 'child'],
  },
];

export const TURN_INTO_TYPES = [
  { id: 'text', label: 'Text' },
  { id: 'h1', label: 'Heading 1' },
  { id: 'h2', label: 'Heading 2' },
  { id: 'h3', label: 'Heading 3' },
  { id: 'bullet', label: 'Bulleted list' },
  { id: 'numbered', label: 'Numbered list' },
  { id: 'todo', label: 'To-do list' },
  { id: 'toggle', label: 'Toggle list' },
  { id: 'quote', label: 'Quote' },
  { id: 'callout', label: 'Callout' },
  { id: 'code', label: 'Code' },
];

export function detectMarkdownShortcut(plainText) {
  const rules = [
    { prefix: '### ', type: 'h3' },
    { prefix: '## ', type: 'h2' },
    { prefix: '# ', type: 'h1' },
    { prefix: '- ', type: 'bullet' },
    { prefix: '* ', type: 'bullet' },
    { prefix: '1. ', type: 'numbered' },
    { prefix: '[] ', type: 'todo' },
    { prefix: '[ ] ', type: 'todo' },
    { prefix: '>> ', type: 'toggle' },
    { prefix: '> ', type: 'quote' },
    { prefix: '!! ', type: 'callout' },
    { prefix: '---', type: 'divider' },
    { prefix: '```', type: 'code' },
  ];
  for (const r of rules) {
    if (plainText === r.prefix) return r.type;
  }
  return null;
}

export const COVER_PRESETS = [
  'linear-gradient(135deg, #dbeafe 0%, #e0e7ff 50%, #f3e8ff 100%)',
  'linear-gradient(135deg, #fce7f3 0%, #fbcfe8 45%, #fde68a 100%)',
  'linear-gradient(135deg, #dcfce7 0%, #bae6fd 50%, #ddd6fe 100%)',
  'linear-gradient(135deg, #ffedd5 0%, #fed7aa 45%, #fecaca 100%)',
  'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #312e81 100%)',
  'linear-gradient(135deg, #134e4a 0%, #0f766e 50%, #0284c7 100%)',
  'linear-gradient(135deg, #3f3f46 0%, #18181b 100%)',
  'linear-gradient(135deg, #f5f5f4 0%, #d6d3d1 100%)',
  'linear-gradient(135deg, #ede9fe 0%, #c4b5fd 50%, #93c5fd 100%)',
];

export const EMOJI_PRESETS = [
  '📝', '📄', '📚', '📓', '📒', '📖', '📌', '📍',
  '💡', '✨', '🔥', '🚀', '⚡', '🎯', '🏆', '💎',
  '👋', '🎉', '❤️', '⭐', '🌟', '🌈', '☀️', '🌙',
  '💻', '🖥️', '📱', '🛠️', '⚙️', '🧠', '🔬', '🎨',
  '📊', '📈', '🗂️', '📁', '✅', '🗓️', '⏰', '🔔',
  '🌱', '🌿', '🍀', '☕', '🍕', '🎵', '🎬', '✈️',
];

export function pillColorClass(value = '') {
  const v = String(value).toLowerCase();
  if (['done', 'ready', 'shipped', 'complete', 'completed', 'green'].some((k) => v.includes(k)))
    return 'pill-green';
  if (['in progress', 'active', 'doing', 'review', 'medium', 'amber'].some((k) => v.includes(k)))
    return 'pill-amber';
  if (['high', 'urgent', 'blocked', 'bug', 'red'].some((k) => v.includes(k))) return 'pill-red';
  if (['design', 'backend', 'purple'].some((k) => v.includes(k))) return 'pill-purple';
  if (['to do', 'backlog', 'frontend', 'low', 'blue'].some((k) => v.includes(k))) return 'pill-blue';
  return 'pill-gray';
}

export function buildPageTree(pages) {
  const byParent = new Map();
  const idSet = new Set(pages.map((p) => p.id));
  for (const p of pages) {
    const key = p.parentId && idSet.has(p.parentId) ? p.parentId : 'root';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(p);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return byParent;
}

export function getBreadcrumbs(pageId, pages) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const chain = [];
  const seen = new Set();
  let cur = byId.get(pageId);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : null;
  }
  return chain;
}

export function stripHtmlToText(html = '') {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

export function sanitizeInlineHtml(dirty = '') {
  const template = document.createElement('template');
  template.innerHTML = String(dirty);
  const allowedTags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'CODE', 'A', 'MARK', 'BR', 'SPAN']);

  const walk = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (!allowedTags.has(child.tagName)) {
          const text = document.createTextNode(child.textContent || '');
          node.replaceChild(text, child);
          continue;
        }
        for (const attr of Array.from(child.attributes)) {
          const name = attr.name.toLowerCase();
          if (child.tagName === 'A' && name === 'href') {
            const val = attr.value.trim();
            if (!/^https?:\/\//i.test(val) && !/^mailto:/i.test(val) && !val.startsWith('/')) {
              child.removeAttribute(attr.name);
            } else {
              child.setAttribute('target', '_blank');
              child.setAttribute('rel', 'noopener noreferrer');
            }
          } else if (name === 'style' && child.tagName === 'SPAN') {
            const safeStyle = attr.value
              .split(';')
              .filter((decl) => /^\s*(color|background-color)\s*:\s*(#[0-9a-f]{3,8}|rgb\([^)]+\)|var\(--[a-z-]+\)|[a-z]+)\s*$/i.test(decl))
              .join(';');
            if (safeStyle) child.setAttribute('style', safeStyle);
            else child.removeAttribute('style');
          } else {
            child.removeAttribute(attr.name);
          }
        }
        walk(child);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        node.removeChild(child);
      }
    }
  };
  walk(template.content);
  return template.innerHTML;
}

export function exportPageToMarkdown(page) {
  const lines = [];
  lines.push(`# ${page.icon ? `${page.icon} ` : ''}${page.title || 'Untitled'}`);
  lines.push('');
  let num = 0;
  for (const b of page.blocks || []) {
    if (b.type === 'numbered') num += 1;
    else num = 0;
    const text = stripHtmlToText(b.content);
    switch (b.type) {
      case 'h1':
        lines.push(`# ${text}`);
        break;
      case 'h2':
        lines.push(`## ${text}`);
        break;
      case 'h3':
        lines.push(`### ${text}`);
        break;
      case 'bullet':
        lines.push(`${'  '.repeat(b.indent || 0)}- ${text}`);
        break;
      case 'numbered':
        lines.push(`${'  '.repeat(b.indent || 0)}${num}. ${text}`);
        break;
      case 'todo':
        lines.push(`- [${b.checked ? 'x' : ' '}] ${text}`);
        break;
      case 'toggle':
        lines.push(`<details><summary>${text}</summary>\n\n${stripHtmlToText(b.toggleBody)}\n\n</details>`);
        break;
      case 'quote':
        lines.push(`> ${text}`);
        break;
      case 'callout':
        lines.push(`> ${b.calloutIcon || '💡'} ${text}`);
        break;
      case 'code':
        lines.push(`\`\`\`${b.language || ''}\n${b.content || ''}\n\`\`\``);
        break;
      case 'divider':
        lines.push('---');
        break;
      case 'image':
        if (b.imageUrl) lines.push(`![${b.caption || 'image'}](${b.imageUrl})`);
        break;
      case 'database': {
        const db = b.database;
        if (db?.columns?.length) {
          lines.push(`### ${db.title || 'Database'}`);
          lines.push(`| ${db.columns.map((c) => c.name).join(' | ')} |`);
          lines.push(`| ${db.columns.map(() => '---').join(' | ')} |`);
          for (const r of db.rows || []) {
            lines.push(`| ${db.columns.map((c) => String(r.cells?.[c.id] ?? '')).join(' | ')} |`);
          }
        }
        break;
      }
      default:
        lines.push(text);
    }
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

export const CODE_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'html',
  'css',
  'json',
  'bash',
  'sql',
  'markdown',
];
