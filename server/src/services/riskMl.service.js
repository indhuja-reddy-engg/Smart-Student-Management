import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Bridge between the Express API and the Python ML model in /ml.
 *
 * The API keeps one Python worker process alive (`predict.py --worker`). The
 * model loads once, then each prediction is one JSON line in and one JSON line
 * out, so a request does not pay the Python startup cost again.
 *
 * Set PYTHON_BIN in server/.env when python is not on PATH.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ML_DIR = path.resolve(HERE, '../../../ml');
const PREDICT_SCRIPT = path.join(ML_DIR, 'predict.py');
const MODEL_PATH = path.join(ML_DIR, 'artifacts', 'risk_model.joblib');
const META_PATH = path.join(ML_DIR, 'artifacts', 'metadata.json');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python';
const TIMEOUT_MS = 15000;

let worker = null;
let nextId = 1;
let stdoutBuffer = '';
let workerStderr = '';
const pending = new Map();

function modelError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function rejectAll(error) {
  pending.forEach((entry) => {
    clearTimeout(entry.timer);
    entry.reject(error);
  });
  pending.clear();
}

function finish(id, error, value) {
  const entry = pending.get(id);
  if (!entry) return;
  pending.delete(id);
  clearTimeout(entry.timer);
  if (error) entry.reject(error);
  else entry.resolve(value);
}

function handleLine(line) {
  let payload;
  try {
    payload = JSON.parse(line);
  } catch {
    rejectAll(modelError('The prediction worker returned an invalid answer.', 'MODEL_ERROR'));
    return;
  }

  if (!payload.ok || !payload.prediction) {
    finish(payload.id, modelError(payload.error || 'The prediction failed.', 'MODEL_ERROR'));
    return;
  }

  finish(payload.id, null, { prediction: payload.prediction, model: payload.model });
}

function getWorker() {
  if (worker && !worker.killed) return worker;

  stdoutBuffer = '';
  workerStderr = '';

  const child = spawn(PYTHON_BIN, ['-u', '-X', 'utf8', PREDICT_SCRIPT, '--worker'], {
    cwd: ML_DIR,
    env: process.env,
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  worker = child;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk;
    let newline = stdoutBuffer.indexOf('\n');
    while (newline >= 0) {
      const line = stdoutBuffer.slice(0, newline).trim();
      stdoutBuffer = stdoutBuffer.slice(newline + 1);
      if (line) handleLine(line);
      newline = stdoutBuffer.indexOf('\n');
    }
  });

  child.stderr.on('data', (chunk) => {
    workerStderr += chunk.toString('utf8');
  });

  child.stdin.on('error', () => {});

  child.on('error', (error) => {
    if (worker === child) worker = null;
    rejectAll(
      modelError(`Could not start Python (${error.code || error.message}).`, 'MODEL_UNAVAILABLE')
    );
  });

  child.on('close', () => {
    if (worker === child) worker = null;
    rejectAll(
      modelError(
        `The prediction worker stopped${workerStderr ? `: ${workerStderr.trim().slice(0, 200)}` : ''}`,
        'MODEL_ERROR'
      )
    );
  });

  return child;
}

process.on('exit', () => {
  if (worker) worker.kill();
});

/** Basic description of the trained model for the UI. */
export function modelInfo() {
  try {
    const metadata = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
    return {
      name: metadata.model_name,
      trainedAt: metadata.trained_at,
      trainedOnSample: Boolean(metadata.dataset?.trained_on_sample),
      note: metadata.dataset?.note || '',
      evaluation: metadata.evaluation
        ? {
            accuracy: metadata.evaluation.accuracy,
            macroF1: metadata.evaluation.macro_f1,
            testRows: metadata.evaluation.test_rows,
          }
        : null,
    };
  } catch {
    return null;
  }
}

/** Sends one feature object to the Python worker and resolves the prediction. */
export function predictWithModel(features) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(PREDICT_SCRIPT) || !fs.existsSync(MODEL_PATH)) {
      reject(modelError('Model files are missing. Run: python ml/train_model.py', 'MODEL_UNAVAILABLE'));
      return;
    }

    const child = getWorker();
    const id = nextId;
    nextId += 1;

    const timer = setTimeout(() => {
      if (pending.delete(id)) {
        try {
          child.kill();
        } catch {
          // The worker is already gone.
        }
        reject(modelError('The prediction model took too long to answer.', 'MODEL_TIMEOUT'));
      }
    }, TIMEOUT_MS);

    pending.set(id, { resolve, reject, timer });

    child.stdin.write(JSON.stringify({ id, features }) + '\n', (error) => {
      if (!error) return;
      finish(id, modelError(`Could not send data to Python: ${error.message}`, 'MODEL_ERROR'));
    });
  });
}
