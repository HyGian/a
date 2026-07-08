import app from './app.js';
import dotenv from 'dotenv';
import { startAlertPolling } from './services/alertService.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Firewall Monitor Backend running on http://localhost:${PORT}`);
  startAlertPolling();
});
