import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    // Load environment variables from .env.local, .env, etc.
    // Empty string as prefix means load all env vars (not just VITE_*)
    const env = loadEnv(mode, process.cwd(), '');

    // Get the API key from environment
    const apiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY;

    if (!apiKey && mode === 'development') {
      console.warn('⚠️  GEMINI_API_KEY not found in environment variables. Make sure .env.local exists with GEMINI_API_KEY=your_key');
    }

    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(apiKey),
        'process.env.GEMINI_API_KEY': JSON.stringify(apiKey)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
