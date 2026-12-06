import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 35_000,
  headers: { Accept: 'application/json' },
});

export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}

export async function analyzeContent({ inputType, content, language = 'en' }) {
  const { data } = await api.post('/investigations/analyze', { inputType, content, language });
  return data.data;
}

export async function analyzeImage({ file, language = 'en' }) {
  const form = new FormData();
  form.append('image', file);
  form.append('language', language);
  const { data } = await api.post('/investigations/analyze-image', form);
  return data.data;
}

export default api;
