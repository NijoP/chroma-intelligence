# Configuration Reference

Chroma Intelligence is zero-configuration by default.

### Default Port Bindings
* **Backend API & WebSocket Server:** `127.0.0.1:3001`
* **Frontend Vite Dev Server:** `localhost:5173`
* **Vite Proxy:** All calls from frontend `/api` and `/ws` are forwarded automatically to `http://127.0.0.1:3001`.

### Environment Variables (Optional)
* `CHROMA_DB_PATH`: Overrides default SQLite file path (`chroma.db`).
* `CHROMA_PORT`: Overrides default port 3001.
* `RUST_LOG`: Configures logging verbosity (`info`, `debug`, `trace`).
