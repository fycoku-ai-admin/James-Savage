import React, { useState, useRef, useEffect } from 'react';
import { Send, MapPin, Search, Brain, Zap, Loader2, Link as LinkIcon, Trash2, Image as ImageIcon, Download, Settings2, Video } from 'lucide-react';
import { sendMessage, generateImage, generateVideo } from '../services/gemini';
import { ChatMode, ChatMessage, ImageAspectRatio, ImageSize } from '../types';

const STORAGE_KEY = 'gemini_mobile_chat_history';

export const ChatView: React.FC = () => {
  // Load initial state from localStorage
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to load chat history", e);
      return [];
    }
  });

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<ChatMode>(ChatMode.FAST);
  
  // Image Generation Settings
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>(ImageAspectRatio.SQUARE);
  const [imageSize, setImageSize] = useState<ImageSize>(ImageSize.ONE_K);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Save to localStorage whenever messages change
  useEffect(() => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (e) {
        console.warn("LocalStorage quota exceeded, could not save history.");
    }
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const handleClear = () => {
    if (window.confirm("Clear chat history?")) {
      setMessages([]);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
        if (mode === ChatMode.IMAGE) {
            // Handle Image Generation
            const response = await generateImage(userMsg.text, imageSize, aspectRatio);
            const imgPart = response.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
            
            if (imgPart?.inlineData?.data) {
                const imageUri = `data:image/png;base64,${imgPart.inlineData.data}`;
                const botMsg: ChatMessage = {
                    id: (Date.now() + 1).toString(),
                    role: 'model',
                    text: `Generated image for: "${userMsg.text}"`,
                    imageUri: imageUri
                };
                setMessages(prev => [...prev, botMsg]);
            } else {
                 throw new Error("No image generated.");
            }

        } else if (mode === ChatMode.VIDEO) {
            // Handle Video Generation
            // Veo supports 16:9 or 9:16 mainly in this setup
            const targetRatio = aspectRatio === ImageAspectRatio.MOBILE ? '9:16' : '16:9';
            const videoUrl = await generateVideo(userMsg.text, targetRatio);
            
            if (videoUrl) {
                const botMsg: ChatMessage = {
                    id: (Date.now() + 1).toString(),
                    role: 'model',
                    text: `Generated video for: "${userMsg.text}"`,
                    videoUri: videoUrl
                };
                setMessages(prev => [...prev, botMsg]);
            } else {
                throw new Error("No video generated.");
            }

        } else {
            // Handle Standard Text/Search/Maps/Thinking
            // Get Location if Maps mode
            let location;
            if (mode === ChatMode.MAPS) {
                try {
                    const pos: GeolocationPosition = await new Promise((resolve, reject) => 
                        navigator.geolocation.getCurrentPosition(resolve, reject)
                    );
                    location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                } catch (e) {
                    console.warn("Location permission denied");
                }
            }

            const history = messages.filter(m => !m.imageUri && !m.videoUri).map(m => ({ // Filter out media responses
                role: m.role,
                parts: [{ text: m.text }]
            }));

            const response = await sendMessage(userMsg.text, mode, history, location);
            
            const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
            const links: Array<{title: string, uri: string}> = [];

            if (groundingChunks) {
                groundingChunks.forEach((chunk: any) => {
                    if (chunk.web) links.push({ title: chunk.web.title, uri: chunk.web.uri });
                    if (chunk.maps) links.push({ title: chunk.maps.title, uri: chunk.maps.uri });
                });
            }

            const botMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: 'model',
                text: response.text || "I couldn't generate a text response.",
                groundingUrls: links
            };
            setMessages(prev => [...prev, botMsg]);
        }

    } catch (error: any) {
        setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: 'model',
            text: (mode === ChatMode.IMAGE || mode === ChatMode.VIDEO) ? "Failed to generate media. Please try again (Check API Key for Veo)." : "Sorry, something went wrong. Please try again."
        }]);
        console.error(error);
    } finally {
        setIsLoading(false);
    }
  };

  const getPlaceholder = () => {
      switch(mode) {
          case ChatMode.SEARCH: return "Ask to search the web...";
          case ChatMode.MAPS: return "Ask for places nearby...";
          case ChatMode.THINKING: return "Ask a complex question...";
          case ChatMode.IMAGE: return "Describe the image you want...";
          case ChatMode.VIDEO: return "Describe the video you want...";
          default: return "Message Gemini...";
      }
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 relative">
      {/* Header / Mode Selector */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-30 flex items-center justify-between">
        <div className="flex gap-2 overflow-x-auto no-scrollbar flex-1 mr-4">
            <ModeButton 
                active={mode === ChatMode.FAST} 
                onClick={() => setMode(ChatMode.FAST)} 
                icon={<Zap size={14} />} 
                label="Fast" 
            />
             <ModeButton 
                active={mode === ChatMode.THINKING} 
                onClick={() => setMode(ChatMode.THINKING)} 
                icon={<Brain size={14} />} 
                label="Think" 
            />
            <ModeButton 
                active={mode === ChatMode.SEARCH} 
                onClick={() => setMode(ChatMode.SEARCH)} 
                icon={<Search size={14} />} 
                label="Search" 
            />
            <ModeButton 
                active={mode === ChatMode.MAPS} 
                onClick={() => setMode(ChatMode.MAPS)} 
                icon={<MapPin size={14} />} 
                label="Maps" 
            />
            <ModeButton 
                active={mode === ChatMode.IMAGE} 
                onClick={() => setMode(ChatMode.IMAGE)} 
                icon={<ImageIcon size={14} />} 
                label="Image" 
            />
            <ModeButton 
                active={mode === ChatMode.VIDEO} 
                onClick={() => setMode(ChatMode.VIDEO)} 
                icon={<Video size={14} />} 
                label="Video" 
            />
        </div>
        {messages.length > 0 && (
            <button 
                onClick={handleClear} 
                className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded-full transition-colors"
                title="Clear History"
            >
                <Trash2 size={18} />
            </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-48">
        {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-[50vh] text-slate-600 opacity-80 animate-in fade-in duration-700">
                <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mb-4 shadow-xl border border-slate-800">
                    <Brain size={32} className="text-indigo-500" />
                </div>
                <p className="font-medium text-slate-400">How can I help you today?</p>
            </div>
        )}
        
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300`}
          >
            <div
              className={`max-w-[85%] rounded-[24px] px-5 py-4 shadow-sm ${
                msg.role === 'user'
                  ? 'bg-slate-800 text-slate-100 rounded-br-sm'
                  : 'bg-transparent text-slate-300 -ml-2'
              }`}
            >
              {msg.imageUri ? (
                <div className="space-y-2">
                    <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-black">
                        <img src={msg.imageUri} alt="Generated" className="w-full h-auto max-h-[300px] object-contain" />
                    </div>
                    <div className="flex justify-between items-center px-1">
                         <p className="text-xs text-slate-400 italic truncate max-w-[200px]">{msg.text}</p>
                         <a href={msg.imageUri} download={`gemini-gen-${msg.id}.png`} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 text-indigo-400">
                            <Download size={14} />
                         </a>
                    </div>
                </div>
              ) : msg.videoUri ? (
                <div className="space-y-2">
                    <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-black">
                        <video controls autoPlay loop playsInline className="w-full h-auto max-h-[300px]" src={msg.videoUri} />
                    </div>
                    <div className="flex justify-between items-center px-1">
                         <p className="text-xs text-slate-400 italic truncate max-w-[200px]">{msg.text}</p>
                         <a href={msg.videoUri} download={`gemini-video-${msg.id}.mp4`} className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 text-indigo-400">
                            <Download size={14} />
                         </a>
                    </div>
                </div>
              ) : (
                <>
                    <div className="whitespace-pre-wrap text-[15px] leading-relaxed font-normal">{msg.text}</div>
                    
                    {/* Grounding Links */}
                    {msg.groundingUrls && msg.groundingUrls.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-800/50 flex flex-wrap gap-2">
                            {msg.groundingUrls.map((link, i) => (
                                <a 
                                    key={i} 
                                    href={link.uri} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 text-xs bg-slate-900 border border-slate-800 px-2 py-1.5 rounded-lg text-indigo-400 hover:text-indigo-300 hover:border-indigo-500/50 transition-colors truncate max-w-full"
                                >
                                    <LinkIcon size={10} />
                                    {link.title || 'Source'}
                                </a>
                            ))}
                        </div>
                    )}
                </>
              )}
            </div>
          </div>
        ))}
        
        {isLoading && (
             <div className="flex justify-start px-2 animate-in fade-in">
                 <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                 </div>
           </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Prompt Bar */}
      <div className="absolute bottom-[80px] left-0 w-full px-4 z-20 pointer-events-none">
        <div className="max-w-3xl mx-auto pointer-events-auto space-y-2">
            
            {/* Media Generation Settings */}
            {(mode === ChatMode.IMAGE || mode === ChatMode.VIDEO) && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar bg-slate-900/90 backdrop-blur-md border border-slate-700/50 p-2 rounded-2xl w-fit animate-in slide-in-from-bottom-5">
                    <div className="flex items-center gap-1 px-2 border-r border-slate-700/50">
                        <Settings2 size={14} className="text-slate-400" />
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Config</span>
                    </div>
                    
                    {/* Aspect Ratio */}
                    <select 
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value as ImageAspectRatio)}
                        className="bg-transparent text-xs text-white focus:outline-none p-1"
                    >
                        {(mode === ChatMode.VIDEO 
                            ? [ImageAspectRatio.WIDE, ImageAspectRatio.MOBILE] 
                            : Object.values(ImageAspectRatio)
                        ).map(r => (
                            <option key={r} value={r} className="bg-slate-900">{r}</option>
                        ))}
                    </select>

                    {/* Image Size (Image only) */}
                    {mode === ChatMode.IMAGE && (
                        <>
                            <div className="w-px h-4 bg-slate-700/50 self-center" />
                            <select 
                                value={imageSize}
                                onChange={(e) => setImageSize(e.target.value as ImageSize)}
                                className="bg-transparent text-xs text-white focus:outline-none p-1"
                            >
                                {Object.values(ImageSize).map(s => (
                                    <option key={s} value={s} className="bg-slate-900">{s}</option>
                                ))}
                            </select>
                        </>
                    )}
                </div>
            )}

            <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-700/50 rounded-[32px] shadow-2xl p-2 flex items-end gap-2 transition-all focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500/50">
            <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                    }
                }}
                placeholder={getPlaceholder()}
                className="w-full bg-transparent text-white placeholder:text-slate-500 px-4 py-3.5 max-h-32 min-h-[52px] focus:outline-none resize-none overflow-y-auto text-[16px]"
                rows={1}
            />
            <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className={`p-3 rounded-full flex-shrink-0 mb-1 transition-all duration-200 ${
                    input.trim() 
                    ? 'bg-white text-black hover:bg-slate-200 shadow-lg shadow-white/10' 
                    : 'bg-slate-800 text-slate-500'
                }`}
            >
                {isLoading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} fill={input.trim() ? "currentColor" : "none"} />}
            </button>
            </div>
        </div>
      </div>
    </div>
  );
};

const ModeButton = ({ active, onClick, icon, label }: any) => (
    <button 
        onClick={onClick}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
            active 
            ? 'bg-slate-800 text-indigo-400 border-indigo-500/30 shadow-sm' 
            : 'bg-transparent text-slate-400 border-transparent hover:bg-slate-900'
        }`}
    >
        {icon}
        {label}
    </button>
);