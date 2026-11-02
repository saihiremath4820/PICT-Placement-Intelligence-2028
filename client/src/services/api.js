import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || "http://localhost:5000/api",
  withCredentials: true,
  // Render's free instance can sleep after inactivity. Allow enough time for
  // the container and MongoDB connection to become ready on the first request.
  timeout: 90000
});

export default api;
