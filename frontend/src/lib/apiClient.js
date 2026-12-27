import axios from "axios";

// VITE_API_URL lets you point the frontend at a different backend without
// code changes. The fallback matches the local FastAPI dev server.
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// One shared axios instance for every store in src/store/, so baseURL
// and headers are defined in exactly one place. Stores import this and
// never create their own clients.
export const apiClient = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});
