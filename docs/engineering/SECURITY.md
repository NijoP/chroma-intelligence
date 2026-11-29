# Security & Sandboxing Policy

## 1. Network Perimeter Security
* The Rust backend binds strictly to `127.0.0.1`. Remote IP addresses (`0.0.0.0`) are forbidden.
* Remote debugging and profiling interfaces are disabled.

## 2. Credential Protection
* Chroma Intelligence never prompts for, stores, or logs user account credentials, session cookies, or payment information.
* `.gitignore` explicitly prevents database artifacts (`*.db`), environment files (`.env`), and private logs from entering version control.

## 3. Strict Sandboxing
* REA observation scripts run in read-only passive mode without code injection into the host process.
