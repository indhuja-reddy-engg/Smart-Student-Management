import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';
import mentorshipRoutes from './routes/mentorship.routes.js';

/**
 * Builds the Express app. This file has no server.listen call, so it can
 * be imported by a test or by the entry file.
 */
const app = express();

// Only the React dev server may call the API from a browser.
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

// Parse JSON and form bodies. A leave attachment is sent as base64 JSON,
// so the limit leaves room for a 2 MB file.
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true }));

// All API routes live under /api.
app.use('/api', apiRoutes);
app.use('/api/mentorship', mentorshipRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
