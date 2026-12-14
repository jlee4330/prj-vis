import {defineConfig,loadEnv} from 'vite';
import {scenarioPlugin} from './server/scenario.js';

export default defineConfig(({mode})=>({
  plugins:[scenarioPlugin(process.env.OPENAI_API_KEY||loadEnv(mode,process.cwd(),'OPENAI_').OPENAI_API_KEY)],
  server:{port:5180,strictPort:true}
}));
