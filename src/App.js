// src/App.js
        import React from 'react';
        import TableEditor from './TableEditor';
        import './App.css';

        function App() {
          return (
            <div className="App" style={{ padding: 20 }}>
              <h1>React Airtable‑Style Table Editor</h1>
              <TableEditor />
            </div>
          );
        }

        export default App;
