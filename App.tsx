import React, { useState } from 'react';
import { MessageSquare, Sparkles, Radio, LayoutGrid, Search } from 'lucide-react';
import { AppView } from './types';
import { ChatView } from './components/ChatView';
import { MediaView } from './components/MediaView';
import { LiveView } from './components/LiveView';

export default function App() {
  const [view, setView] = useState<AppView>(AppView.DASHBOARD);

  const renderContent = () => {
    switch (view) {
      case AppView.CHAT:
        return <ChatView />;
      case AppView.MEDIA:
        return <MediaView />;
      case AppView.LIVE:
        return <LiveView />;
      case AppView.DASHBOARD:
      default:
        return <Dashboard onNavigate={setView} />;
    }
  };

  return (
    <div className="h-screen w-full flex flex-col bg-slate-950 text-white">
      {/* Main Content Area */}
      <main className="flex-1 w-full relative overflow-hidden">
        {renderContent()}
      </main>

      {/* Persistent Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 w-full bg-slate-900/95 backdrop-blur border-t border-slate-800 pb-safe z-50">
        <div className="flex justify-around items-center p-3">
          <NavItem 
            icon={<LayoutGrid size={24} />} 
            label="Home" 
            active={view === AppView.DASHBOARD} 
            onClick={() => setView(AppView.DASHBOARD)} 
          />
          <NavItem 
            icon={<MessageSquare size={24} />} 
            label="Chat" 
            active={view === AppView.CHAT} 
            onClick={() => setView(AppView.CHAT)} 
          />
          <NavItem 
            icon={<Sparkles size={24} />} 
            label="Studio" 
            active={view === AppView.MEDIA} 
            onClick={() => setView(AppView.MEDIA)} 
          />
          <NavItem 
            icon={<Radio size={24} />} 
            label="Live" 
            active={view === AppView.LIVE} 
            onClick={() => setView(AppView.LIVE)} 
          />
        </div>
      </nav>
    </div>
  );
}

const Dashboard = ({ onNavigate }: { onNavigate: (v: AppView) => void }) => {
    return (
        <div className="p-6 space-y-8 overflow-y-auto h-full pb-24 relative">
            {/* External Link Logo */}
            <a 
                href="https://vertexaisearch.cloud.google.com/home/cid/30659192-7350-425a-b729-21c7629aafa9?hl=en_US&_gl=1*1p074j3*_ga*MTI3MTA1OTU5MC4xNzY4MDI3NDYx*_ga_WH2QY8WWF5*czE3NjgyMDE5OTQkbzYkZzEkdDE3NjgyMDY1MTAkajUzJGwwJGgw"
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-6 right-6 p-3 bg-slate-900 border border-slate-800 rounded-full text-indigo-400 hover:bg-slate-800 transition-colors shadow-lg z-10 hover:scale-105 active:scale-95"
                title="Vertex AI Search"
            >
                <Search size={20} />
            </a>

            <header className="space-y-2 mt-8">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    I love you destinie philpot
                </h1>
                <p className="text-slate-400">curt if you have any suggestions let me know</p>
            </header>

            <div className="grid grid-cols-1 gap-4">
                <DashboardCard 
                    title="AI Chat" 
                    desc="Thinking, Search & Maps" 
                    icon={<MessageSquare className="text-indigo-400" size={32} />}
                    onClick={() => onNavigate(AppView.CHAT)}
                    color="bg-indigo-900/20 border-indigo-500/30"
                />
                <DashboardCard 
                    title="Creative Studio" 
                    desc="Images, Veo Video & Edits" 
                    icon={<Sparkles className="text-purple-400" size={32} />}
                    onClick={() => onNavigate(AppView.MEDIA)}
                    color="bg-purple-900/20 border-purple-500/30"
                />
                <DashboardCard 
                    title="Live Conversation" 
                    desc="Real-time Voice Mode" 
                    icon={<Radio className="text-red-400" size={32} />}
                    onClick={() => onNavigate(AppView.LIVE)}
                    color="bg-red-900/20 border-red-500/30"
                />
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <h3 className="font-semibold text-slate-300 mb-2">Capabilities</h3>
                <div className="flex flex-wrap gap-2">
                    {['Gemini 3 Pro', 'Veo 3.1', 'Flash 2.5', 'Live API', 'Maps', 'Search'].map(tag => (
                        <span key={tag} className="px-3 py-1 bg-slate-800 rounded-full text-xs text-slate-400">{tag}</span>
                    ))}
                </div>
            </div>
        </div>
    )
}

const DashboardCard = ({ title, desc, icon, onClick, color }: any) => (
    <button 
        onClick={onClick}
        className={`w-full p-6 rounded-3xl border flex items-center justify-between transition-transform active:scale-98 ${color}`}
    >
        <div className="text-left">
            <h2 className="text-xl font-bold text-white mb-1">{title}</h2>
            <p className="text-sm text-slate-400">{desc}</p>
        </div>
        <div className="p-3 bg-slate-950/50 rounded-2xl">
            {icon}
        </div>
    </button>
)

const NavItem = ({ icon, label, active, onClick }: any) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors ${
      active ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'
    }`}
  >
    {icon}
    <span className="text-[10px] font-medium">{label}</span>
  </button>
);