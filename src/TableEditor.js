 // src/TableEditor.js
        import React, { useState } from 'react';
        import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
        import { evaluate } from 'mathjs';

        // Simple undo/redo hook
        function useUndoState(initial) {
          const [state, setState] = useState({ past: [], present: initial, future: [] });
          const set = (newPresent) =>
            setState(({ past, present }) => ({ past: [...past, present], present: newPresent, future: [] }));
          const undo = () =>
            setState(({ past, present, future }) => {
              if (past.length === 0) return { past, present, future };
              const previous = past[past.length - 1];
              return {
                past: past.slice(0, -1),
                present: previous,
                future: [present, ...future],
              };
            });
          const redo = () =>
            setState(({ past, present, future }) => {
              if (future.length === 0) return { past, present, future };
              const next = future[0];
              return { past: [...past, present], present: next, future: future.slice(1) };
            });
          return [state.present, { set, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 }];
        }

        export default function TableEditor() {
          // initial two columns and two rows
          const initial = {
            columns: [
              { id: 'col0', name: 'A', type: 'string' },
              { id: 'col1', name: 'B', type: 'number' },
              { id: 'col2', name: 'C', type: 'number' },
            ],
            rows: [
              { id: 'row0', cells: { col0: '', col1: '', col2: '' } },
              { id: 'row1', cells: { col0: '', col1: '', col2: '' } },
            ],
          };
          const [table, { set: setTable, undo, redo, canUndo, canRedo }] = useUndoState(initial);
          const { columns, rows } = table;
          const [editing, setEditing] = useState(null);

          const onCellChange = (rowId, colId, raw) => {
            setEditing(null);
            setTable({
              columns,
              rows: rows.map((r) => {
                if (r.id !== rowId) return r;
                let val = raw;
                // formulas
                if (val.startsWith('=')) {
                  try {
                    const expr = val.slice(1);
                    val = evaluate(expr, r.cells).toString();
                  } catch {
                    val = '#ERR';
                  }
                } else {
                  // numeric validation
                  const col = columns.find((c) => c.id === colId);
                  if (col.type === 'number' && val !== '' && isNaN(val)) {
                    val = '#ERR';
                  }
                }
                return { ...r, cells: { ...r.cells, [colId]: val } };
              }),
            });
          };

          const addRow = () => {
            const newRow = { id: `row${Date.now()}`, cells: {} };
            columns.forEach((c) => (newRow.cells[c.id] = ''));
            setTable({ columns, rows: [...rows, newRow] });
          };
          const removeRow = (rowId) => setTable({ columns, rows: rows.filter((r) => r.id !== rowId) });

          const addColumn = () => {
            const name = prompt('Column name:');
            if (!name) return;
            const id = `col${Date.now()}`;
            const newCols = [...columns, { id, name, type: 'string' }];
            const newRows = rows.map((r) => ({ ...r, cells: { ...r.cells, [id]: '' } }));
            setTable({ columns: newCols, rows: newRows });
          };
          const removeColumn = (colId) => {
            const newCols = columns.filter((c) => c.id !== colId);
            const newRows = rows.map((r) => {
              const cells = { ...r.cells };
              delete cells[colId];
              return { ...r, cells };
            });
            setTable({ columns: newCols, rows: newRows });
          };

          const onDragEnd = (res) => {
            if (!res.destination) return;
            if (res.type === 'ROW') {
              const newRows = Array.from(rows);
              const [m] = newRows.splice(res.source.index, 1);
              newRows.splice(res.destination.index, 0, m);
              setTable({ columns, rows: newRows });
            } else if (res.type === 'COLUMN') {
              const newCols = Array.from(columns);
              const [m] = newCols.splice(res.source.index, 1);
              newCols.splice(res.destination.index, 0, m);
              setTable({ columns: newCols, rows });
            }
          };

          return (
            <div>
              <div style={{ marginBottom: 10 }}>
                <button onClick={addRow}>Add Row</button>{' '}
                <button onClick={addColumn}>Add Column</button>{' '}
                <button onClick={undo} disabled={!canUndo}>Undo</button>{' '}
                <button onClick={redo} disabled={!canRedo}>Redo</button>
              </div>
              <DragDropContext onDragEnd={onDragEnd}>
                <table className="table-editor">
                  {/* COLUMN DRAG & DROP */}
                  <Droppable droppableId="columns" direction="horizontal" type="COLUMN">
                    {(prov) => (
                      <thead ref={prov.innerRef} {...prov.droppableProps}>
                        <tr>
                          <th></th>
                          {columns.map((col, i) => (
                            <Draggable draggableId={col.id} index={i} key={col.id}>
                              {(p) => (
                                <th ref={p.innerRef} {...p.draggableProps} style={{ ...p.draggableProps.style }}>
                                  <span {...p.dragHandleProps} style={{ cursor: 'move', marginRight: 4 }}>☰</span>
                                  {col.name}
                                  <button onClick={() => removeColumn(col.id)} style={{ marginLeft: 4 }}>×</button>
                                </th>
                              )}
                            </Draggable>
                          ))}
                          {prov.placeholder}
                        </tr>
                      </thead>
                    )}
                  </Droppable>
                  {/* ROW DRAG & DROP */}
                  <Droppable droppableId="rows" type="ROW">
                    {(prov) => (
                      <tbody ref={prov.innerRef} {...prov.droppableProps}>
                        {rows.map((row, ri) => (
                          <Draggable key={row.id} draggableId={row.id} index={ri}>
                            {(p) => (
                              <tr ref={p.innerRef} {...p.draggableProps}>
                                <td {...p.dragHandleProps} style={{ cursor: 'move' }}>☰</td>
                                {columns.map((col) => (
                                  <td
                                    key={col.id}
                                    onDoubleClick={() => setEditing({ rowId: row.id, colId: col.id })}
                                  >
                                    {editing &&
                                    editing.rowId === row.id &&
                                    editing.colId === col.id ? (
                                      <input
                                        autoFocus
                                        defaultValue={row.cells[col.id]}
                                        onBlur={(e) =>
                                          onCellChange(row.id, col.id, e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            onCellChange(row.id, col.id, e.target.value);
                                          }
                                        }}
                                      />
                                    ) : (
                                      row.cells[col.id]
                                    )}
                                  </td>
                                ))}
                                <td>
                                  <button onClick={() => removeRow(row.id)}>Delete</button>
                                </td>
                              </tr>
                            )}
                          </Draggable>
                        ))}
                        {prov.placeholder}
                      </tbody>
                    )}
                  </Droppable>
                </table>
              </DragDropContext>
            </div>
          );
        }