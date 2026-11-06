import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for consistent error extraction
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    let errorMessage = 'An unexpected network error occurred.';
    if (error.response) {
      // Backend returned an error response
      errorMessage = error.response.data?.error || error.response.data?.detail || `Error ${error.response.status}: Server responded with an error`;
    } else if (error.request) {
      // Request was made but no response was received (e.g. backend server is down)
      errorMessage = 'Unable to reach backend server. Please ensure the Django server is running on port 8000.';
    }
    return Promise.reject(new Error(errorMessage));
  }
);

export const checkHealth = async () => {
  const response = await apiClient.get('/health/');
  return response.data;
};

export default apiClient;

