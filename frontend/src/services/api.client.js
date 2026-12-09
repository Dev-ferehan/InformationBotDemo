import axios from "axios";

/**
 * Configured axios instance for API communication.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || " https://informationbotdemo-2.onrender.com",

  headers: {
    "Content-Type": "application/json",
  },
});

export { apiClient };
