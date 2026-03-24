import express from 'express';
import axios from 'axios';
import { createClient } from 'redis';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const redisClient = createClient({ url: process.env.REDIS_URL || 'redis://redis:6379' });
redisClient.connect();

const TIMEOUT = { FULL: 3000, PARTIAL: 10000, EMERGENCY: 30000 };

// Health check loop (every 30s)
setInterval(async () => {
  try {
    const mode = await detectMode();
    console.log(`Mode: ${mode}`);
    redisClient.set('cluster_mode', mode);
  } catch (err) {
    console.error('Mode detection error:', err.message);
  }
}, 30000);

async function ping(url, timeout) {
  try {
    await axios.get(url, { timeout });
    return true;
  } catch {
    return false;
  }
}

async function detectMode() {
  const m1Ok = await ping('http://10.8.0.10:8000/health', 3000);
  const mbOk = await ping('http://10.8.0.20:3000/health', 3000);
  if (m1Ok && mbOk) return 'FULL';
  if (m1Ok && !mbOk) return 'PARTIAL';
  return 'EMERGENCY';
}

function getASR(mode) {
  if (mode !== 'EMERGENCY') return 'http://10.8.0.10:8000/transcribe'; // M1 CoreML
  return 'http://faster-whisper:8001/transcribe'; // VPS CPU
}

function getLLM(mode) {
  if (mode !== 'EMERGENCY') return 'http://10.8.0.10:11434'; // M1 Ollama
  return 'http://ollama:11434'; // VPS Ollama
}

function getFFmpeg(mode) {
  if (mode == 'FULL') return 'http://10.8.0.20'; // MacBook VideoToolbox
  if (mode == 'PARTIAL') return 'http://faster-whisper:8001'; // VPS CPU
  return 'http://faster-whisper:8001'; // VPS CPU
}

app.get('/health', async (req, res) => {
  try {
    const mode = await detectMode();
    const status = mode === 'EMERGENCY' ? 'degraded' : 'healthy';
    const services = {
      asr: await ping('http://10.8.0.10:8000/health', 3000) || await ping('http://faster-whisper:8001/health', 6000),
      tts: await ping('http://piper:5000/health', 3000),
      llm: await ping('http://10.8.0.10:11434/api/tags', 3000) || await ping('http://ollama:11434/api/tags', 6000),
    };
    res.json({ status, mode, services });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/transcribe', async (req, res) => {
  const mode = await redisClient.get('cluster_mode') || 'EMERGENCY';
  const url = getASR(mode);
  const timeout = TIMEOUT[mode];
  try {
    const response = await axios.post(url, req.body, { timeout });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'ASR failed', cause: err.message });
  }
});

app.post('/api/chat', async (req, res) => {
  const mode = await redisClient.get('cluster_mode') || 'EMERGENCY';
  const url = `${getLLM(mode)}/api/generate`;
  const timeout = TIMEOUT[mode];
  try {
    const response = await axios.post(url, req.body, { timeout });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'LLM failed', cause: err.message });
  }
});

app.post('/api/speak', async (req, res) => {
  try {
    const response = await axios.post('http://piper:5000', req.body, { timeout: 5000 });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: 'TTS failed', cause: err.message });
  }
});

app.all('*', (req, res) => res.status(404).json({ error: 'Not found' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Gateway listening on port ${PORT}`));