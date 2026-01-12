import React, { useState, useRef, useEffect } from 'react';
import { Image, Video, Wand2, Upload, Maximize2, FileVideo, Download, Loader2, Play, Pause, Volume2, VolumeX, Repeat } from 'lucide-react';
import { generateImage, editImage, generateVideo, analyzeContent } from '../services/gemini';
import { ImageAspectRatio, ImageSize, MediaType } from '../types';

export const MediaView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MediaType>(MediaType.IMAGE_GEN);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Settings
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>(ImageAspectRatio.SQUARE);
  const [size, setSize] = useState<ImageSize>(ImageSize.ONE_K);
  
  // File Upload
  const [selectedFile, setSelectedFile] = useState<{data: string, mime: string} | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Strip prefix
        const base64Data = base64String.split(',')[1];
        setSelectedFile({ data: base64Data, mime: file.type });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!prompt && activeTab !== MediaType.IMAGE_EDIT) return; 
    setIsLoading(true);
    setError(null);
    setResultUrl(null);

    try {
      if (activeTab === MediaType.IMAGE_GEN) {
        // Generate Image (Pro)
        const res = await generateImage(prompt, size, aspectRatio);
        const imgPart = res.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
        if (imgPart?.inlineData?.data) {
           setResultUrl(`data:image/png;base64,${imgPart.inlineData.data}`);
        } else {
           setError("No image generated.");
        }

      } else if (activeTab === MediaType.IMAGE_EDIT) {
        // Edit Image (Nano Banana)
        if (!selectedFile) throw new Error("Please upload an image to edit.");
        const res = await editImage(prompt, selectedFile.data, selectedFile.mime);
         const imgPart = res.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
        if (imgPart?.inlineData?.data) {
           setResultUrl(`data:image/png;base64,${imgPart.inlineData.data}`);
        } else {
           setError("No image edited.");
        }

      } else if (activeTab === MediaType.VIDEO_GEN) {
        // Veo Video
        // Map UI aspect ratio to Veo supported strings if necessary, though enum matches well
        const videoUrl = await generateVideo(
            prompt, 
            aspectRatio === ImageAspectRatio.MOBILE ? '9:16' : '16:9',
            selectedFile?.data,
            selectedFile?.mime
        );
        setResultUrl(videoUrl);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Operation failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 pb-24 overflow-y-auto no-scrollbar">
      {/* Tabs */}
      <div className="flex p-2 bg-slate-900 sticky top-0 z-10 gap-1 border-b border-slate-800">
        <TabButton 
            active={activeTab === MediaType.IMAGE_GEN} 
            onClick={() => setActiveTab(MediaType.IMAGE_GEN)} 
            icon={<Image size={16}/>} label="Gen Image" 
        />
        <TabButton 
            active={activeTab === MediaType.IMAGE_EDIT} 
            onClick={() => setActiveTab(MediaType.IMAGE_EDIT)} 
            icon={<Wand2 size={16}/>} label="Edit Image" 
        />
        <TabButton 
            active={activeTab === MediaType.VIDEO_GEN} 
            onClick={() => setActiveTab(MediaType.VIDEO_GEN)} 
            icon={<Video size={16}/>} label="Veo Video" 
        />
      </div>

      <div className="p-5 space-y-6">
        
        {/* Aspect Ratio / Size Controls */}
        <div className="grid grid-cols-2 gap-4">
             {activeTab !== MediaType.IMAGE_EDIT && (
                <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-medium uppercase">Aspect Ratio</label>
                    <select 
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value as ImageAspectRatio)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white focus:ring-2 focus:ring-indigo-500"
                    >
                        {Object.values(ImageAspectRatio).map(r => (
                            <option key={r} value={r}>{r}</option>
                        ))}
                    </select>
                </div>
             )}
             
             {activeTab === MediaType.IMAGE_GEN && (
                <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-medium uppercase">Quality Size</label>
                    <select 
                        value={size}
                        onChange={(e) => setSize(e.target.value as ImageSize)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white focus:ring-2 focus:ring-indigo-500"
                    >
                         {Object.values(ImageSize).map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                </div>
             )}
        </div>

        {/* File Upload for Edit / Video */}
        {(activeTab === MediaType.IMAGE_EDIT || activeTab === MediaType.VIDEO_GEN) && (
            <div className="space-y-2">
                <label className="text-xs text-slate-400 font-medium uppercase">
                    {activeTab === MediaType.VIDEO_GEN ? "Reference Image (Optional)" : "Source Image (Required)"}
                </label>
                <div className="relative border-2 border-dashed border-slate-700 rounded-2xl bg-slate-900/50 hover:bg-slate-900 transition-colors">
                    <input 
                        type="file" 
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 z-10 cursor-pointer"
                    />
                    <div className="p-6 flex flex-col items-center justify-center text-slate-400">
                        {selectedFile ? (
                             <span className="text-indigo-400 font-medium flex items-center gap-2">
                                <Image size={16} /> Image Loaded
                             </span>
                        ) : (
                            <>
                                <Upload size={24} className="mb-2" />
                                <span className="text-xs">Tap to upload</span>
                            </>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* Prompt */}
        <div className="space-y-2">
             <label className="text-xs text-slate-400 font-medium uppercase">Prompt</label>
             <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={activeTab === MediaType.IMAGE_EDIT ? "Ex: Add a retro filter..." : "Ex: A cyberpunk cat in a neon city..."}
                className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 text-white focus:ring-2 focus:ring-indigo-500 min-h-[100px] resize-none"
             />
        </div>
        
        {/* Veo Billing Warning */}
        {activeTab === MediaType.VIDEO_GEN && (
            <p className="text-xs text-yellow-500/80 bg-yellow-900/10 p-2 rounded-lg">
                Veo requires a paid API Key project. You will be prompted to select a key.
                <a href="https://ai.google.dev/gemini-api/docs/billing" className="underline ml-1">Docs</a>
            </p>
        )}

        {/* Generate Button */}
        <button
            onClick={handleSubmit}
            disabled={isLoading || (!prompt && activeTab !== MediaType.IMAGE_EDIT) || (activeTab === MediaType.IMAGE_EDIT && !selectedFile)}
            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-900/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
            {isLoading ? <Loader2 className="animate-spin" /> : <Wand2 size={20} />}
            {isLoading ? 'Creating...' : 'Generate'}
        </button>

        {/* Error */}
        {error && (
            <div className="p-4 bg-red-900/20 border border-red-800 rounded-xl text-red-200 text-sm">
                {error}
            </div>
        )}

        {/* Result */}
        {resultUrl && (
            <div className="mt-6 space-y-2 animate-fade-in">
                <label className="text-xs text-slate-400 font-medium uppercase">Result</label>
                <div className="rounded-2xl overflow-hidden border border-slate-700 bg-black">
                    {activeTab === MediaType.VIDEO_GEN ? (
                        <VideoPlayer src={resultUrl} />
                    ) : (
                        <img src={resultUrl} alt="Generated" className="w-full h-auto" />
                    )}
                </div>
                <a 
                    href={resultUrl} 
                    download={`gemini-creation.${activeTab === MediaType.VIDEO_GEN ? 'mp4' : 'png'}`}
                    className="block w-full text-center py-2 bg-slate-800 rounded-xl text-sm text-indigo-300 hover:text-indigo-200"
                >
                    Download
                </a>
            </div>
        )}
      </div>
    </div>
  );
};

const VideoPlayer = ({ src }: { src: string }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [isLooping, setIsLooping] = useState(true);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);

    // Initial AutoPlay
    useEffect(() => {
        if(videoRef.current) {
            videoRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
    }, [src]);

    const togglePlay = () => {
        if (videoRef.current) {
            if (isPlaying) {
                videoRef.current.pause();
            } else {
                videoRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const toggleMute = () => {
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    const toggleLoop = () => {
        if (videoRef.current) {
            videoRef.current.loop = !isLooping;
            setIsLooping(!isLooping);
        }
    }

    const handleTimeUpdate = () => {
        if (videoRef.current) {
            setCurrentTime(videoRef.current.currentTime);
            const progress = (videoRef.current.currentTime / videoRef.current.duration) * 100;
            setProgress(isNaN(progress) ? 0 : progress);
        }
    };

    const handleLoadedMetadata = () => {
        if (videoRef.current) {
            setDuration(videoRef.current.duration);
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = Number(e.target.value);
        if (videoRef.current) {
            const time = (val / 100) * videoRef.current.duration;
            videoRef.current.currentTime = time;
            setProgress(val);
        }
    };

    const formatTime = (time: number) => {
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    return (
        <div className="relative group bg-black w-full h-auto aspect-video flex flex-col justify-center">
            <video 
                ref={videoRef}
                src={src}
                className="w-full h-full object-contain"
                loop={isLooping}
                muted={isMuted}
                playsInline
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={() => setIsPlaying(false)}
                onClick={togglePlay}
            />
            
            {/* Play Button Overlay (Big) when paused */}
            {!isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
                    <div className="p-4 bg-black/50 rounded-full backdrop-blur-sm">
                        <Play size={32} className="text-white fill-white ml-1" />
                    </div>
                </div>
            )}

            {/* Controls Bar */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-6 flex flex-col gap-2 transition-opacity duration-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                {/* Seek Bar */}
                <input 
                    type="range"
                    min="0"
                    max="100"
                    value={progress}
                    onChange={handleSeek}
                    className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-indigo-500"
                />

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={togglePlay} className="text-white hover:text-indigo-400 transition-colors">
                            {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                        </button>
                        
                        <div className="text-[10px] font-medium text-slate-300 tabular-nums">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                         <button 
                            onClick={toggleLoop} 
                            className={`transition-colors ${isLooping ? 'text-indigo-400' : 'text-slate-400 hover:text-white'}`}
                            title="Toggle Loop"
                        >
                            <Repeat size={18} />
                        </button>

                        <button onClick={toggleMute} className="text-slate-200 hover:text-white">
                            {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

const TabButton = ({ active, onClick, icon, label }: any) => (
    <button 
        onClick={onClick}
        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition-all ${
            active 
            ? 'bg-slate-800 text-white' 
            : 'text-slate-500 hover:bg-slate-900'
        }`}
    >
        {icon}
        {label}
    </button>
);