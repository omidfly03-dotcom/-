import { useRef, useState } from 'react';
import { Loader2, Mic, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import type { UserRole, VoiceCommandAction } from '../types/gold';

interface VoiceAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  contextSummary: Record<string, unknown>;
  userRole: UserRole;
  authToken?: string | null;
  onExecuteAction: (action: VoiceCommandAction) => void;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
}

const QUICK_DIRECT_COMMANDS: Array<{ label: string; creatorOnly?: boolean; action: VoiceCommandAction }> = [
  {
    label: 'بهترین فرصت آربیتراژ را باز کن',
    creatorOnly: true,
    action: {
      action: 'show_best_arbitrage',
      spokenReply: 'صفحه موتور آربیتراژ آرام باز شد و بهترین مسیر کم‌اثر با بیشترین سود خالص انتخاب گردید.',
      parameters: { section: 'arbitrage' },
    },
  },
  {
    label: 'ثبت درخواست مکتوب بنکداری',
    action: {
      action: 'create_written_request',
      spokenReply: 'درخواست مکتوب بنکداری در بخش حسابداری ثبت شد و آماده پیگیری است.',
      parameters: {
        section: 'accounting',
        accountingTab: 'requests',
        requestCategory: 'بنکداری',
        requestText: 'درخواست استعلام مظنه و حواله ۲۰ مثقال آبشده عیار ۷۵۰ از بنکداری',
      },
    },
  },
  {
    label: 'فاکتور ۱۰ گرم طلای نو (اجرت ۱۵٪)',
    action: {
      action: 'prefill_invoice',
      spokenReply: 'پیش‌فاکتور ۱۰ گرم طلای ۱۸ عیار با اجرت ۱۵ درصد، سود ۷ درصد و مالیات ۱۰ درصد آماده شد.',
      parameters: {
        section: 'accounting',
        accountingTab: 'invoice',
        invoiceKind: 'new_jewelry',
        weightGrams: 10,
        makingFeePct: 15,
        profitPct: 7,
        vatPct: 10,
      },
    },
  },
  {
    label: 'تبدیل ۵۰۰ گرم عیار ۷۰۵ به ۷۵۰',
    action: {
      action: 'convert_purity',
      spokenReply: 'آزمایشگاه ری‌گیری باز شد و تبدیل ۵۰۰ گرم طلای ۱۷ عیار به معادل ۱۸ عیار آماده محاسبه است.',
      parameters: { section: 'assay', weightGrams: 500, fromPurity: 705, toPurity: 750 },
    },
  },
  {
    label: 'تراز حساب بنکداری رضایی',
    action: {
      action: 'filter_ledger',
      spokenReply: 'دفتر کل همکاران باز شد و حساب بنکداری زرگری رضایی فیلتر گردید.',
      parameters: { section: 'accounting', accountingTab: 'ledger', searchQuery: 'رضایی' },
    },
  },
  {
    label: 'طلاهای بین ۱۰ تا ۱۰۰ میلیون را نشان بده',
    action: {
      action: 'filter_showroom_budget',
      spokenReply: 'ویترین الکترونیک تبلتی باز شد و اقلام موجود در بازه ۱۰ تا ۱۰۰ میلیون تومان فیلتر گردیدند.',
      parameters: {
        section: 'showroom',
        minBudgetToman: 10_000_000,
        maxBudgetToman: 100_000_000,
      },
    },
  },
  {
    label: 'گزارش سود و زیان ماهانه',
    action: {
      action: 'open_reports',
      spokenReply: 'بخش گزارش‌های اینفوگرافیک سود و زیان روی بازه ماهانه باز شد.',
      parameters: {
        section: 'reports',
        reportPeriod: 'monthly',
      },
    },
  },
  {
    label: 'چک‌های صیادی و معوقه',
    action: {
      action: 'open_cheques',
      spokenReply: 'کارتابل استعلام چک‌های صیادی، بدهی‌ها و حساب‌های معوقه باز شد.',
      parameters: {
        section: 'accounting',
        accountingTab: 'cheques',
      },
    },
  },
  {
    label: 'نمایش تابلوی نرخ مغازه',
    action: {
      action: 'toggle_display_board',
      spokenReply: 'تابلوی نمایشگر تمام‌صفحه نرخ لحظه‌ای فعال شد.',
      parameters: { openBoard: true },
    },
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceAssistantDrawer({
  open,
  onClose,
  contextSummary,
  userRole,
  authToken,
  onExecuteAction,
}: VoiceAssistantDrawerProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'سلام، من جارویس زربان هستم. می‌توانید با فرمان صوتی فارسی کل گالری را مدیریت کنید؛ مثلاً: «طلاهای بین ۱۰ تا ۱۰۰ میلیون را نشان بده»، «گزارش سود و زیان ماهانه»، یا «چک‌های صیادی و معوقه».',
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [continuousMode, setContinuousMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const continuousRef = useRef(false);
  continuousRef.current = continuousMode;

  const visibleShortcuts = QUICK_DIRECT_COMMANDS.filter((c) => !c.creatorOnly || userRole === 'creator');

  if (!open) return null;

  const speakPersian = async (text: string, onDone?: () => void) => {
    if (!ttsEnabled || !text) {
      onDone?.();
      return;
    }
    setIsSpeaking(true);
    const finish = () => {
      setIsSpeaking(false);
      onDone?.();
    };
    try {
      const resp = await fetch('/api/voice-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          audio.onended = finish;
          audio.onerror = finish;
          await audio.play();
          return;
        }
      }
      // Graceful browser TTS fallback if server TTS isn't available
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'fa-IR';
        utter.onend = finish;
        utter.onerror = finish;
        window.speechSynthesis.speak(utter);
        return;
      }
    } catch {
      // Ignore audio playback failure silently
    }
    finish();
  };

  const sendCommandText = async (commandText: string) => {
    const trimmed = commandText.trim();
    if (!trimmed) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: trimmed }]);
    setIsLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const resp = await fetch('/api/voice-command', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: trimmed,
          context: contextSummary,
          history: historyPayload,
          role: userRole,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'error',
            text: data?.error || 'خطا در پردازش دستور هوشمند. از دستورات سریع پایین هم می‌توانید استفاده کنید.',
          },
        ]);
        return;
      }

      const action = data as VoiceCommandAction;
      onExecuteAction(action);
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: action.spokenReply },
      ]);
      void speakPersian(action.spokenReply, () => {
        if (continuousRef.current) {
          setTimeout(() => {
            if (continuousRef.current) void startVoiceCapture();
          }, 350);
        }
      });
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'error',
          text: 'ارتباط با سرور برقرار نشد. می‌توانید از دستورات سریع مستقیم در پایین استفاده کنید.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const stopRecording = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const startVoiceCapture = async () => {
    if (isListening) {
      stopRecording();
      return;
    }

    // Prefer native Persian Web Speech API when available for fast dictation
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'fa-IR';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          if (transcript) {
            void sendCommandText(transcript);
          }
        };
        rec.onerror = () => {
          setIsListening(false);
        };
        rec.onend = () => {
          setIsListening(false);
        };
        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
        return;
      } catch {
        // Fall through to MediaRecorder + server Gemini transcription
      }
    }

    // Fallback: record audio clip & send to server-side Gemini gemini-3.5-transcribe
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          const src = ctx.createMediaStreamSource(stream);
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          audioCtxRef.current = ctx;
          const tick = () => {
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((s, v) => s + v, 0) / Math.max(1, data.length);
            setMicLevel(Math.min(1, avg / 90));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // Optional volume meter failed; recording continues normally
      }

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
        setMicLevel(0);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setIsLoading(true);
        try {
          const buffer = await blob.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          let binary = '';
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const audioBase64 = btoa(binary);
          const resp = await fetch('/api/voice-transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType: blob.type || 'audio/webm' }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            setMessages((prev) => [
              ...prev,
              { id: `e_${Date.now()}`, role: 'error', text: data?.error || 'خطا در تبدیل صدا به متن.' },
            ]);
            setIsLoading(false);
            return;
          }
          if (data.transcript) {
            await sendCommandText(data.transcript);
          } else {
            setIsLoading(false);
          }
        } catch {
          setMessages((prev) => [
            ...prev,
            { id: `e_${Date.now()}`, role: 'error', text: 'ارسال پیام صوتی با خطا مواجه شد.' },
          ]);
          setIsLoading(false);
        }
      };
      mediaRecorderRef.current = recorder;
      setIsListening(true);
      recorder.start();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'error',
          text: 'دسترسی به میکروفون برقرار نشد. لطفاً مجوز میکروفون را بررسی کنید یا دستور خود را تایپ نمایید.',
        },
      ]);
    }
  };

  const handleQuickCommand = (item: (typeof QUICK_DIRECT_COMMANDS)[number]) => {
    setMessages((prev) => [
      ...prev,
      { id: `qu_${Date.now()}`, role: 'user', text: item.label },
      { id: `qa_${Date.now()}`, role: 'assistant', text: item.action.spokenReply },
    ]);
    onExecuteAction(item.action);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-start bg-slate-950/45 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="جارویس زربان">
      <div className="w-full max-w-md h-full bg-white dark:bg-[#0F1621] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">جارویس زربان</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              دستیار صوتی هوشمند مدیریت گالری و بازار طلا
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setContinuousMode((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors ${
                continuousMode
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {continuousMode ? 'مکالمه پیوسته روشن' : 'مکالمه پیوسته'}
            </button>
            <button
              type="button"
              onClick={() => setTtsEnabled((v) => !v)}
              aria-label={ttsEnabled ? 'خاموش کردن پخش صوتی پاسخ' : 'روشن کردن پخش صوتی پاسخ'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4 text-amber-600" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopRecording();
                onClose();
              }}
              aria-label="بستن دستیار صوتی"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* JARVIS Orbital Audio-Reactive Core */}
        <div className="px-5 py-4 border-b border-slate-800/70 zarban-jarvis-chamber flex items-center gap-4">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full border border-amber-400/50 border-t-amber-300 border-l-transparent ${
                isListening || isLoading || isSpeaking ? 'jarvis-orb-ring' : ''
              }`}
              style={{ opacity: isListening || isSpeaking ? 0.95 : 0.55 }}
            />
            <div
              className={`absolute inset-1.5 rounded-full border border-amber-200/40 border-b-amber-500 border-r-transparent ${
                isListening || isLoading || isSpeaking ? 'jarvis-orb-ring-reverse' : ''
              }`}
            />
            <div
              className={`w-8 h-8 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fde68a,#d97706_62%,#78350f)] shadow-[0_0_24px_rgba(217,119,6,0.45)] transition-transform duration-150 ${
                isListening || isSpeaking ? 'jarvis-orb-active' : ''
              }`}
              style={{
                transform: isListening && micLevel > 0 ? `scale(${1 + micLevel * 0.25})` : undefined,
              }}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-xs font-semibold text-amber-200">
              {isListening
                ? 'در حال شنیدن فرمان صوتی...'
                : isLoading
                  ? 'در حال تحلیل هوشمند درخواست...'
                  : isSpeaking
                    ? 'در حال پاسخ صوتی...'
                    : 'آماده دریافت فرمان فارسی'}
            </div>
            <div className="text-[11px] text-slate-400 leading-relaxed">
              کنترل سریع ویترین تبلتی، گزارش‌های سود و زیان، استعلام صیادی، فاکتور رسمی و دفتر همکاران.
            </div>
          </div>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-slate-900 text-white dark:bg-amber-600 mr-8'
                  : m.role === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 ml-4'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 ml-6'
              }`}
            >
              {m.text}
            </div>
          ))}
          {isLoading && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              در حال پردازش دستور...
            </div>
          )}
          {isSpeaking && (
            <div className="text-xs text-amber-700 dark:text-amber-400">در حال پخش صوتی پاسخ...</div>
          )}
        </div>

        {/* Deterministic Direct Shortcuts */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            دستورات سریع مستقیم (بدون نیاز به هوش مصنوعی)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleShortcuts.map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                onClick={() => handleQuickCommand(cmd)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-amber-500 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 transition-colors"
              >
                {cmd.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice & Text Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCommandText(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => void startVoiceCapture()}
            aria-label={isListening ? 'توقف ضبط صدا' : 'شروع فرمان صوتی'}
            className={`inline-flex items-center justify-center rounded-xl w-11 h-11 shrink-0 transition-colors ${
              isListening
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-amber-600 text-white hover:bg-amber-500'
            }`}
          >
            {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? 'در حال گوش دادن...' : 'دستور فارسی را بنویسید یا صحبت کنید...'}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />

          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="ارسال دستور"
            className="inline-flex items-center justify-center rounded-xl w-11 h-11 shrink-0 bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 disabled:opacity-40 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
