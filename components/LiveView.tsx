import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Volume2, Radio, Activity } from 'lucide-react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../utils/audioUtils';

export const LiveView: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState<number>(0); // Visualization
  
  // Refs for audio handling
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null); // To hold the active session
  const streamRef = useRef<MediaStream | null>(null);

  const cleanup = () => {
    if (sessionRef.current) {
        // No close method on session, usually closing context/stream is enough or simply stop sending
        sessionRef.current = null;
    }
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }
    if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
    }
    setIsConnected(false);
  };

  const startSession = async () => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        // Initialize Audio Contexts
        const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        audioContextRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;

        // Get Mic Stream
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        // Setup Connect
        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-12-2025',
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                },
                systemInstruction: "You are a helpful, witty, and concise AI assistant for a mobile user.",
            },
            callbacks: {
                onopen: () => {
                    setIsConnected(true);
                    
                    // Input Processing (Mic -> PCM -> Gemini)
                    const source = inputCtx.createMediaStreamSource(stream);
                    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
                    
                    processor.onaudioprocess = (e) => {
                        if (isMuted) return;
                        const inputData = e.inputBuffer.getChannelData(0);
                        
                        // Simple volume meter logic
                        let sum = 0;
                        for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
                        setVolume(Math.sqrt(sum / inputData.length) * 100); // Scale roughly

                        const pcmBlob = createPcmBlob(inputData);
                        
                        // Send to session
                        sessionPromise.then(session => {
                             session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };

                    source.connect(processor);
                    processor.connect(inputCtx.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                    // Audio Output
                    const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                    if (audioData) {
                        const raw = base64ToUint8Array(audioData);
                        const buffer = await decodeAudioData(raw, outputCtx);
                        
                        // Audio Queueing
                        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
                        
                        const source = outputCtx.createBufferSource();
                        source.buffer = buffer;
                        source.connect(outputCtx.destination);
                        source.start(nextStartTimeRef.current);
                        
                        nextStartTimeRef.current += buffer.duration;
                    }

                    // Handle Interruption
                    if (msg.serverContent?.interrupted) {
                        // In a real app we would track active nodes and stop them
                        nextStartTimeRef.current = outputCtx.currentTime; 
                    }
                },
                onclose: () => {
                    console.log("Session closed");
                    setIsConnected(false);
                },
                onerror: (err) => {
                    console.error("Session error", err);
                    setIsConnected(false);
                }
            }
        });

        sessionRef.current = sessionPromise;

    } catch (e) {
        console.error("Failed to start session", e);
        alert("Microphone access failed or API unavailable.");
    }
  };

  const toggleSession = () => {
      if (isConnected) {
          cleanup();
      } else {
          startSession();
      }
  };

  useEffect(() => {
      return () => cleanup();
  }, []);

  return (
    <div className="flex flex-col h-full bg-slate-900 items-center justify-center p-6 relative overflow-hidden">
        
        {/* Background Ambient Effect */}
        <div className={`absolute inset-0 bg-gradient-to-b from-indigo-500/10 to-purple-500/10 transition-opacity duration-1000 ${isConnected ? 'opacity-100' : 'opacity-0'}`} />

        <div className="z-10 flex flex-col items-center space-y-12">
            
            <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold text-white tracking-tight">Gemini Live</h2>
                <p className="text-slate-400 text-sm max-w-xs mx-auto">
                    Real-time conversational AI. <br/> Speak naturally.
                </p>
            </div>

            {/* Orb Visualization */}
            <div className="relative">
                <div className={`w-48 h-48 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isConnected 
                    ? 'bg-gradient-to-tr from-indigo-600 to-purple-600 shadow-2xl shadow-indigo-500/50' 
                    : 'bg-slate-800'
                }`}>
                    {isConnected ? (
                        <Activity 
                            size={64} 
                            className="text-white opacity-80"
                            style={{ transform: `scale(${1 + Math.min(volume/10, 0.5)})` }} // React to volume
                        />
                    ) : (
                        <Radio size={64} className="text-slate-600" />
                    )}
                </div>
                
                {/* Ripple Effect */}
                {isConnected && (
                    <>
                        <div className="absolute inset-0 border border-indigo-500/30 rounded-full animate-ping" />
                        <div className="absolute -inset-4 border border-purple-500/20 rounded-full animate-pulse" />
                    </>
                )}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-6">
                 {/* Mute Toggle (Only when active) */}
                 {isConnected && (
                     <button 
                        onClick={() => setIsMuted(!isMuted)}
                        className={`p-4 rounded-full ${isMuted ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-white'}`}
                    >
                        {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
                     </button>
                 )}

                 {/* Main Toggle */}
                 <button
                    onClick={toggleSession}
                    className={`px-8 py-4 rounded-full font-bold text-lg shadow-lg transition-transform active:scale-95 ${
                        isConnected 
                        ? 'bg-red-500 text-white hover:bg-red-600' 
                        : 'bg-indigo-500 text-white hover:bg-indigo-600'
                    }`}
                 >
                    {isConnected ? 'End Session' : 'Start Live'}
                 </button>
            </div>
        </div>
    </div>
  );
};
