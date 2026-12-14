import { useEffect, useRef, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { askAssistant } from '../api/features.api';
import { cn } from '../lib/cn';
import { SparkIcon } from '../components/icons';

const suggestions = [
  'What is my attendance percentage?',
  'Which subjects need improvement?',
  'What assignments are pending?',
  'What are my upcoming examinations?',
  'What should I study this week?',
];

const greeting = {
  role: 'assistant',
  text: 'Ask me about your attendance, marks, pending assignments or examinations. I answer only from your own record.',
  note: '',
};

/**
 * AI academic assistant. The reply is generated on the server, where the key
 * lives, and the server sends only this student's record to the model.
 */
export default function AssistantPage() {
  const [messages, setMessages] = useState([greeting]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);

  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const speechSupported =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  /** Reads one answer aloud, when the student asked for voice. */
  const say = (text) => {
    if (!speak || typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const send = async (question) => {
    const text = (question ?? input).trim();
    if (!text || sending) return;

    setMessages((current) => [...current, { role: 'user', text }]);
    setInput('');
    setSending(true);
    setError('');

    try {
      const payload = await askAssistant(text);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: payload.data.answer,
          note: payload.data.note,
          source: payload.data.source,
        },
      ]);
      say(payload.data.answer);
    } catch (askError) {
      setError(askError.message);
    } finally {
      setSending(false);
    }
  };

  const startListening = () => {
    if (!speechSupported || listening) return;

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };

    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      setError('The microphone could not be used. Type your question instead.');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Study support · AI assistant"
        title="Academic assistant"
        description="Answers come from your attendance, marks, assignments and calendar through the server. The API key never reaches the browser."
        actions={
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-navy-800">
            <input
              type="checkbox"
              checked={speak}
              onChange={(event) => setSpeak(event.target.checked)}
              className="h-4 w-4 rounded border-line text-brand-700 focus:ring-brand-500"
            />
            Read answers aloud
          </label>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_300px]">
        <Card className="flex min-h-[520px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={cn(
                  'flex gap-3',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                {message.role === 'assistant' && (
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-700/15">
                    <SparkIcon size={15} />
                  </span>
                )}

                <div
                  className={cn(
                    'max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed',
                    message.role === 'user'
                      ? 'bg-navy-800 text-paper'
                      : 'border border-line bg-canvas/50 text-navy-900'
                  )}
                >
                  <p className="whitespace-pre-wrap">{message.text}</p>
                  {message.note && (
                    <p className="mt-2 border-t border-line/80 pt-2 text-[11px] text-muted">
                      {message.note}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                  <SparkIcon size={15} />
                </span>
                <div className="rounded-xl border border-line bg-canvas/50 px-4 py-3">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-navy-300"
                        style={{ animationDelay: `${dot * 120}ms` }}
                      />
                    ))}
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {error && (
            <p className="mx-5 mb-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
            className="flex items-end gap-2 border-t border-line px-5 py-4"
          >
            <label htmlFor="assistant-input" className="sr-only">
              Ask a question
            </label>
            <textarea
              id="assistant-input"
              rows={2}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about attendance, marks or deadlines…"
              className="min-h-[44px] flex-1 resize-none rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-navy-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />

            {speechSupported && (
              <Button
                variant={listening ? 'secondary' : 'outline'}
                onClick={startListening}
                className="h-11"
                aria-label="Speak your question"
              >
                {listening ? 'Listening…' : 'Voice'}
              </Button>
            )}

            <Button type="submit" loading={sending} className="h-11">
              Send
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <p className="eyebrow">Try a question</p>
            <div className="mt-2 space-y-1.5">
              {suggestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => send(question)}
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-left text-xs text-navy-800 transition-colors hover:border-brand-300 hover:bg-brand-50/50"
                >
                  {question}
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <p className="eyebrow">How it works</p>
            <ul className="mt-2 space-y-2 text-xs text-muted">
              <li>The server builds a record from your own data.</li>
              <li>
                Gemini answers only from that record. Without a key, the same record
                answers through fixed rules.
              </li>
              <li>No other student&apos;s data is ever sent.</li>
            </ul>
            <Badge variant="neutral" size="sm" className="mt-3">
              Voice input uses the browser
            </Badge>
          </Card>
        </div>
      </div>
    </div>
  );
}
