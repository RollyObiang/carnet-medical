import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { pool } from './db.js';
import { requireAuth } from './middleware/requireAuth.js';
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import documentRoutes from './routes/documents.js';
import rateLimit from 'express-rate-limit';
import emergencyRoutes from './routes/emergency.js';
import publicRoutes from './routes/public.js';
import directoryRoutes from './routes/directory.js';
import appointmentRoutes from './routes/appointments.js';

const app = express();

// Indispensable sur Vercel (reverse proxy) pour rate-limit et cookies
app.set('trust proxy', 1);

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://carnet-medical-98rx.vercel.app' ,
  'https://carnet-medical.vercel.app',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', database: 'down' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/patients', requireAuth, patientRoutes);
app.use('/api/documents', requireAuth, documentRoutes);
app.use('/api/emergency', requireAuth, emergencyRoutes);
app.use('/api/directory', requireAuth, directoryRoutes);
app.use('/api/appointments', requireAuth, appointmentRoutes);

// Route publique : limitée à 60 requêtes / 15 min par adresse IP, contre le balayage de jetons
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/public', publicLimiter, publicRoutes);

// Gestion des erreurs : toujours en JSON, sans détails techniques pour le client
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Fichier trop volumineux (10 Mo maximum)'
        : "Erreur lors de l'envoi du fichier";
    return res.status(400).json({ error: message });
  }
  if (err.code === 'INVALID_FILE_TYPE') {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Erreur interne du serveur' });
});

// En développement local uniquement : Vercel gère l'écoute HTTP en production
if (!process.env.VERCEL) {
  const port = process.env.PORT || 4000;
  app.listen(port, () => {
    console.log(`Serveur démarré sur http://localhost:${port}`);
  });
}

export default app;