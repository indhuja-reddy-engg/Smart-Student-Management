import { buildStudentContext, askGemini, ruleAnswer } from '../services/ai.service.js';
import { integrations } from '../config/env.js';

/**
 * POST /api/ai/chat
 * The student id comes from the token. The model sees only that student's
 * record, so it cannot answer for someone else.
 */
export async function chat(req, res) {
  const { message } = req.body || {};

  if (!message || !String(message).trim()) {
    return res.status(400).json({ success: false, message: 'Ask a question first' });
  }

  if (String(message).length > 1000) {
    return res
      .status(400)
      .json({ success: false, message: 'Please keep the question under 1000 characters' });
  }

  const studentId = req.user.student?._id;

  if (!studentId) {
    return res
      .status(403)
      .json({ success: false, message: 'The assistant is available to students only' });
  }

  const context = await buildStudentContext(studentId);

  if (!context) {
    return res.status(404).json({ success: false, message: 'Student record not found' });
  }

  const question = String(message).trim();
  let answer = null;
  let source = 'rules';

  if (integrations.gemini) {
    answer = await askGemini(context, question);
    if (answer) source = 'gemini';
  }

  if (!answer) {
    answer = ruleAnswer(context, question);
  }

  res.json({
    success: true,
    data: {
      answer,
      source,
      // Told to the client so the interface can say why it is rule-based.
      note: integrations.gemini
        ? source === 'gemini'
          ? 'Answered by Gemini from your records.'
          : 'The AI service did not answer, so this reply comes from your records directly.'
        : 'Gemini is not configured. This reply is built from your records directly.',
    },
  });
}
