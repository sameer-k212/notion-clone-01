import { useState } from 'react';
import { Columns3, Plus, Table2, Trash2, X } from 'lucide-react';
import { createDatabaseData, pillColorClass, uid } from '../utils/blockHelpers';

export default function DatabaseBlock({ block, onChange }) {
  const db = block.database || createDatabaseData('table');
  const columns = db.columns || [];
  const rows = db.rows || [];
  const view = db.view || 'table';
  const statusCol =
    columns.find((c) => c.id === db.statusColumnId) ||
    columns.find((c) => c.type === 'select') ||
    null;
  const titleCol = columns.find((c) => c.type === 'text') || columns[0];

  const [dragCardId, setDragCardId] = useState(null);
  const [dragOverOpt, setDragOverOpt] = useState(null);
  const [addingCol, setAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState('text');

  const updateDb = (patch) => {
    onChange({ database: { ...db, ...patch } });
  };

  const updateCell = (rowId, colId, value) => {
    updateDb({
      rows: rows.map((r) =>
        r.id === rowId ? { ...r, cells: { ...(r.cells || {}), [colId]: value } } : r
      ),
    });
  };

  const addRow = (initialCells = {}) => {
    const cells = {};
    for (const c of columns) {
      if (initialCells[c.id] !== undefined) cells[c.id] = initialCells[c.id];
      else if (c.type === 'checkbox') cells[c.id] = false;
      else if (c.type === 'select') cells[c.id] = c.options?.[0] || '';
      else cells[c.id] = '';
    }
    updateDb({ rows: [...rows, { id: uid(), cells }] });
  };

  const deleteRow = (rowId) => {
    updateDb({ rows: rows.filter((r) => r.id !== rowId) });
  };

  const addColumn = () => {
    const name = newColName.trim();
    if (!name) return;
    const col = {
      id: `col_${uid()}`,
      name,
      type: newColType,
      ...(newColType === 'select' ? { options: ['To Do', 'In Progress', 'Done'] } : {}),
    };
    updateDb({ columns: [...columns, col] });
    setNewColName('');
    setNewColType('text');
    setAddingCol(false);
  };

  const renameColumn = (colId, name) => {
    updateDb({
      columns: columns.map((c) => (c.id === colId ? { ...c, name } : c)),
    });
  };

  const deleteColumn = (colId) => {
    if (columns.length <= 1) return;
    updateDb({
      columns: columns.filter((c) => c.id !== colId),
      statusColumnId: db.statusColumnId === colId ? null : db.statusColumnId,
    });
  };

  const addStatusColumnOption = () => {
    if (!statusCol) return;
    const label = window.prompt('New column status name:');
    if (!label?.trim()) return;
    const clean = label.trim();
    if (statusCol.options?.includes(clean)) return;
    updateDb({
      columns: columns.map((c) =>
        c.id === statusCol.id ? { ...c, options: [...(c.options || []), clean] } : c
      ),
    });
  };

  const cycleSelectOption = (rowId, col) => {
    const opts = col.options || [];
    if (!opts.length) return;
    const row = rows.find((r) => r.id === rowId);
    const current = row?.cells?.[col.id];
    const nextIdx = (opts.indexOf(current) + 1) % opts.length;
    updateCell(rowId, col.id, opts[nextIdx]);
  };

  return (
    <div className="db-block" contentEditable={false}>
      <div className="db-header">
        <input
          className="db-title-input"
          value={db.title || ''}
          placeholder="Untitled database"
          onChange={(e) => updateDb({ title: e.target.value })}
        />

        <div className="db-controls">
          <div className="db-view-tabs">
            <button
              className={`db-view-tab ${view === 'table' ? 'active' : ''}`}
              onClick={() => updateDb({ view: 'table' })}
            >
              <Table2 size={13} /> Table
            </button>
            <button
              className={`db-view-tab ${view === 'kanban' ? 'active' : ''}`}
              onClick={() => updateDb({ view: 'kanban' })}
            >
              <Columns3 size={13} /> Board
            </button>
          </div>
          {view === 'table' && (
            <button className="btn btn-sm" onClick={() => setAddingCol((v) => !v)}>
              <Plus size={13} /> Column
            </button>
          )}
          {view === 'kanban' && statusCol && (
            <button className="btn btn-sm" onClick={addStatusColumnOption}>
              <Plus size={13} /> Group
            </button>
          )}
        </div>
      </div>

      {addingCol && (
        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '8px 12px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-sidebar)',
            flexWrap: 'wrap',
          }}
        >
          <input
            className="db-cell-input"
            style={{
              width: 180,
              border: '1px solid var(--border-strong)',
              borderRadius: 5,
              padding: '4px 8px',
              background: 'var(--bg-card)',
            }}
            placeholder="Column name"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addColumn()}
            autoFocus
          />
          <select
            className="db-cell-select"
            style={{
              width: 120,
              border: '1px solid var(--border-strong)',
              borderRadius: 5,
              padding: '4px 6px',
              background: 'var(--bg-card)',
            }}
            value={newColType}
            onChange={(e) => setNewColType(e.target.value)}
          >
            <option value="text">Text</option>
            <option value="select">Select tag</option>
            <option value="checkbox">Checkbox</option>
            <option value="date">Date</option>
          </select>
          <button className="btn btn-primary btn-sm" onClick={addColumn}>
            Add
          </button>
          <button className="btn btn-sm" onClick={() => setAddingCol(false)}>
            Cancel
          </button>
        </div>
      )}

      {view === 'table' ? (
        <>
          <div className="db-table-scroll">
            <table className="db-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.id}>
                      <div className="db-col-header">
                        <input
                          className="db-col-input"
                          value={col.name}
                          onChange={(e) => renameColumn(col.id, e.target.value)}
                        />
                        {columns.length > 1 && (
                          <button
                            className="icon-btn"
                            style={{ width: 20, height: 20 }}
                            title="Delete column"
                            onClick={() => deleteColumn(col.id)}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="db-row-del" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((col) => {
                      const val = row.cells?.[col.id];
                      if (col.type === 'checkbox') {
                        return (
                          <td key={col.id}>
                            <div className="db-cell-check">
                              <input
                                type="checkbox"
                                checked={!!val}
                                onChange={(e) => updateCell(row.id, col.id, e.target.checked)}
                                style={{ width: 15, height: 15, accentColor: 'var(--accent)' }}
                              />
                            </div>
                          </td>
                        );
                      }
                      if (col.type === 'select') {
                        return (
                          <td key={col.id}>
                            <button
                              type="button"
                              className={`status-pill ${pillColorClass(val)}`}
                              title="Click to cycle status"
                              onClick={() => cycleSelectOption(row.id, col)}
                            >
                              {val || 'Set…'}
                            </button>
                          </td>
                        );
                      }
                      if (col.type === 'date') {
                        return (
                          <td key={col.id}>
                            <input
                              type="date"
                              className="db-cell-input"
                              value={val || ''}
                              onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                            />
                          </td>
                        );
                      }
                      return (
                        <td key={col.id}>
                          <input
                            className="db-cell-input"
                            value={val || ''}
                            placeholder="Empty"
                            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                          />
                        </td>
                      );
                    })}
                    <td className="db-row-del">
                      <button
                        className="icon-btn"
                        style={{ width: 24, height: 24 }}
                        title="Delete row"
                        onClick={() => deleteRow(row.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="db-add-row" onClick={() => addRow()}>
            <Plus size={14} /> New row
          </button>
        </>
      ) : (
        <div className="kanban-board">
          {(statusCol?.options || ['To Do', 'In Progress', 'Done']).map((opt) => {
            const colRows = rows.filter((r) => {
              const v = statusCol ? r.cells?.[statusCol.id] : null;
              if (!v && opt === (statusCol?.options?.[0] || 'To Do')) return true;
              return v === opt;
            });

            return (
              <div
                key={opt}
                className={`kanban-col ${dragOverOpt === opt ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  if (!e.dataTransfer?.types?.includes('text/kanban-card')) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverOpt(opt);
                }}
                onDragLeave={() => setDragOverOpt((cur) => (cur === opt ? null : cur))}
                onDrop={(e) => {
                  if (!e.dataTransfer?.types?.includes('text/kanban-card')) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverOpt(null);
                  const droppedId = e.dataTransfer.getData('text/kanban-card') || dragCardId;
                  if (droppedId && statusCol) {
                    updateCell(droppedId, statusCol.id, opt);
                  }
                  setDragCardId(null);
                }}
              >
                <div className="kanban-col-header">
                  <span className={`status-pill ${pillColorClass(opt)}`} style={{ margin: 0 }}>
                    {opt}
                  </span>
                  <span className="kanban-count">{colRows.length}</span>
                </div>

                {colRows.map((row) => (
                  <div
                    key={row.id}
                    className="kanban-card"
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setDragCardId(row.id);
                      e.dataTransfer.setData('text/kanban-card', row.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragCardId(null);
                      setDragOverOpt(null);
                    }}
                  >
                    <div className="kanban-card-top">
                      <textarea
                        rows={2}
                        className="kanban-card-title"
                        value={titleCol ? row.cells?.[titleCol.id] || '' : ''}
                        placeholder="Card title…"
                        onChange={(e) => {
                          e.target.style.height = 'auto';
                          e.target.style.height = `${e.target.scrollHeight}px`;
                          if (titleCol) updateCell(row.id, titleCol.id, e.target.value);
                        }}
                      />
                      <button
                        className="icon-btn"
                        style={{ width: 20, height: 20 }}
                        onClick={() => deleteRow(row.id)}
                        title="Delete card"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div className="kanban-card-meta">
                      {columns
                        .filter((c) => c.id !== titleCol?.id && c.id !== statusCol?.id)
                        .map((c) => {
                          const v = row.cells?.[c.id];
                          if (c.type === 'checkbox') {
                            return (
                              <label
                                key={c.id}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 11,
                                  color: 'var(--text-muted)',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={!!v}
                                  onChange={(e) => updateCell(row.id, c.id, e.target.checked)}
                                />
                                {c.name}
                              </label>
                            );
                          }
                          if (!v) return null;
                          return (
                            <span key={c.id} className={`kanban-tag-chip ${pillColorClass(v)}`}>
                              {v}
                            </span>
                          );
                        })}
                    </div>
                  </div>
                ))}

                <button
                  className="kanban-add-card"
                  onClick={() =>
                    addRow(statusCol ? { [statusCol.id]: opt } : {})
                  }
                >
                  <Plus size={13} /> New card
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
