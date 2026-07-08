import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes.js';
import ruleRoutes from './routes/ruleRoutes.js';
import logRoutes from './routes/logRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { errorHandler } from './middleware/errorMiddleware.js';
import { monitorViewController } from './controllers/monitorViewController.js';

dotenv.config();

const app = express();

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/rules', ruleRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/client', clientRoutes);
app.use('/api/alert', alertRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.get('/api/monitor/view', monitorViewController);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api', (req, res) => {
  res.json({
    message: 'Firewall Monitor API',
    version: '1.0.0',
    endpoints: {
      auth:   '/api/auth',
      rules:  '/api/rules',
      logs:   '/api/logs',
      dashboard: '/api/dashboard',
      client: '/api/client',
      health: '/api/health',
    }
  });
});

app.use(errorHandler);

export default app;
