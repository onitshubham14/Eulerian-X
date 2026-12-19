import { defineConfig, loadEnv } from 'vite';
import { handleApi } from './server.js';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return { plugins: [{ name: 'reflection-api', configureServer(server) { server.middlewares.use((req,res,next) => req.url.startsWith('/api/') ? handleApi(req,res,env) : next()); } }] };
});
