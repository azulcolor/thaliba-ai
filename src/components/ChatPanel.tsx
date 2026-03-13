import { ChatMessage } from '@/types';
import { Send, Bot, User, Mic, MicOff } from 'lucide-react';
import ProjectDropdown from './ProjectDropdown';
import { useState, useRef, useEffect, useCallback } from 'react';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  projects: import('@/types').Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
}

export default function ChatPanel({ messages, onSendMessage, isLoading, projects, activeProjectId, onSelectProject }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'es-ES';

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTrans = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTrans += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTrans) {
          finalTranscriptRef.current += finalTrans + ' ';
        }
        
        setInput(finalTranscriptRef.current + interimTranscript);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'network') {
          alert('Error de red: Intenta de nuevo. Chrome/Edge recomendados.');
        }
        setIsListening(false);
      };
    }

    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, []);

  const sendMessage = useCallback((text: string) => {
    const trimmedText = text.trim();
    if (!trimmedText || isLoading) return;
    onSendMessage(trimmedText);
    setInput('');
    finalTranscriptRef.current = '';
    // Reset height next tick
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }, 0);
  }, [onSendMessage, isLoading]);

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) {
      alert('Tu navegador no soporta el reconocimiento de voz de forma nativa.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      // UX Improvement: Auto-send after stopping voice if there's content
      if (input.trim()) {
        sendMessage(input);
      }
    } else {
      try {
        finalTranscriptRef.current = '';
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error('Failed to start recognition:', err);
      }
    }
  }, [isListening, input, sendMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
      }
      sendMessage(input);
    }
  };

  const placeholderText = () => {
    if (isListening) return "Escuchando... (di algo)";
    return "Escribe tareas o notas...";
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#fafafa] dark:bg-[#252526] relative">
      <div className="p-5 flex flex-col items-center justify-center relative z-20">
        <div className="w-full relative z-10 flex flex-col gap-4">
          <div className="flex items-center gap-3 w-full justify-center mt-2">
            <Bot className="w-6 h-6 text-primary" />
            <div>
              <h2 className="font-semibold text-black dark:text-white leading-tight">Thaliba</h2>
              <p className="text-[10px] text-gray-500 dark:text-gray-400">Organizador Inteligente</p>
            </div>
          </div>
          
          <ProjectDropdown projects={projects} activeProjectId={activeProjectId} onSelectProject={onSelectProject} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-6">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex items-end space-x-2 max-w-[90%] ${msg.sender === 'user' ? 'flex-row-reverse space-x-reverse' : 'flex-row'}`}>
              <div className={`flex-shrink-0 rounded-md p-1.5 ${msg.sender === 'user' ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'bg-gray-200 dark:bg-[#333333] text-gray-600 dark:text-gray-300'}`}>
                {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div className={`p-3 rounded-lg text-[13px] leading-relaxed ${
                msg.sender === 'user' 
                  ? 'bg-[var(--color-primary)] text-white rounded-br-sm' 
                  : 'bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#3a3a3a] text-gray-700 dark:text-gray-200 rounded-bl-sm shadow-sm'
              }`}>
                {msg.text}
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="flex items-end space-x-2 max-w-[90%]">
               <div className="flex-shrink-0 rounded-md p-1.5 bg-gray-200 dark:bg-[#333333] text-gray-600 dark:text-gray-300">
                  <Bot className="w-4 h-4" />
               </div>
               <div className="p-3 rounded-lg bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#3a3a3a] text-gray-700 dark:text-gray-200 rounded-bl-sm shadow-sm flex items-center space-x-1.5 h-[38px]">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
               </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-[#fafafa] dark:bg-[#252526]" id="tour-chat-input">
        <form onSubmit={handleSubmit} className="relative flex flex-col gap-2">
          <div className="relative flex items-end gap-2 bg-white dark:bg-[#2d2d2d] border border-gray-200 dark:border-[#3a3a3a] rounded-md p-1.5 pr-2 focus-within:border-[var(--color-primary)] transition-all shadow-sm">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder={placeholderText()}
              className="flex-1 bg-transparent border-none text-gray-800 dark:text-gray-100 py-1.5 pl-2 resize-none focus:outline-none placeholder:text-gray-400 text-[13px] disabled:opacity-50 min-h-[36px] max-h-[200px]"
            />
            <div className="flex items-center gap-1.5 pb-0.5">
              <button
                type="button"
                onClick={toggleListening}
                disabled={isLoading}
                className={`p-1.5 rounded-md transition-all ${isListening ? 'bg-[var(--color-primary)] text-white animate-pulse' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-[#333]'}`}
                title={isListening ? "Detener y enviar" : "Hablar a Thaliba"}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="p-1.5 rounded-md bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] transition-colors disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </form>
        <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5 text-center">
          {isListening ? "El texto aparece conforme hablas. Detén el micro para enviar." : "Enter: enviar | Shift+Enter: nueva línea"}
        </p>
      </div>
    </div>
  );
}
