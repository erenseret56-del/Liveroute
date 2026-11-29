import cors from 'cors';
import express from 'express';

import { env, providers } from './config/env.js';
import { errorHandler } from './middleware/errors.js';
import { router } from './routes/index.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cors({ origin: env.corsOrigins.includes('*') ? true : env.corsOrigins }));
app.use(express.json({ limit: '256kb' }));

app.use('/api', router);
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});
app.use(errorHandler);

app.listen(env.port, '0.0.0.0', () => {
  console.log(`LiveRoute API listening on http://0.0.0.0:${env.port}`);
  console.log('Integrations:', JSON.stringify(providers));
});
