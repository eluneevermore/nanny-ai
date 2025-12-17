import React, { useState, useEffect, useRef } from 'react';
import { Bell, Volume2, VolumeX, History, Radio, Link as LinkIcon, AlertTriangle } from 'lucide-react';
import { BroadcastMessage, CryEvent } from '../types';
import { playBase64Audio } from '../utils/audioUtils';
import Peer, { DataConnection } from 'peerjs';

export const ParentStation: React.FC = () => {
  const [events, setEvents] = useState<CryEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [targetId, setTargetId] = useState('');
  const [connectionError, setConnectionError] = useState('');
  
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);

  useEffect(() => {
    const peer = new Peer();
    peerRef.current = peer;

    peer.on('error', (err) => {
      console.error(err);
      setIsConnecting(false);
      setConnectionError('Connection failed. Check ID.');
    });

    return () => {
      peer.destroy();
    };
  }, []);

  const connectToStation = () => {
    if (!targetId || !peerRef.current) return;
    
    setIsConnecting(true);
    setConnectionError('');

    const conn = peerRef.current.connect(targetId);
    
    conn.on('open', () => {
      setIsConnected(true);
      setIsConnecting(false);
      connRef.current = conn;
    });

    conn.on('data', (data: any) => {
      handleMessage(data as BroadcastMessage);
    });

    conn.on('close', () => {
      setIsConnected(false);
      setIsConnecting(false);
      connRef.current = null;
    });

    conn.on('error', (err) => {
      console.error(err);
      setIsConnecting(false);
      setConnectionError('Link lost.');
    });
  };

  const handleMessage = (msg: BroadcastMessage) => {
    if (msg.type === 'CRY_DETECTED') {
      handleCryEvent(msg.payload);
    }
  };

  const handleCryEvent = (event: CryEvent) => {
    setEvents(prev => [event, ...prev]);
    
    // Trigger System Notification
    if (Notification.permission === 'granted') {
      new Notification('Baby Cry Detected!', {
        body: 'The baby monitor detected crying sounds.',
      });
    }

    if (autoPlay) {
      playBase64Audio(event.audioBase64);
    }
  };

  const requestNotificationPermission = () => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  };

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  if (!isConnected) {
    return (
      <div className="flex flex-col h-full max-w-md mx-auto p-6 bg-white shadow-xl rounded-xl justify-center">
        <div className="text-center space-y-6">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-purple-100 rounded-full">
            <LinkIcon className="w-10 h-10 text-purple-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Connect to Baby Station</h2>
            <p className="text-slate-500 mt-2">Enter the ID displayed on the Baby Station device.</p>
          </div>
          
          <div className="space-y-4">
            <input 
              type="text" 
              placeholder="Enter Device ID (e.g. 12345)"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none text-center font-mono text-lg"
            />
            <button 
              onClick={connectToStation}
              disabled={isConnecting || !targetId}
              className="w-full py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              {isConnecting ? 'Connecting...' : 'Link Device'}
            </button>
            {connectionError && (
              <p className="text-red-500 text-sm flex items-center justify-center gap-1">
                <AlertTriangle className="w-4 h-4" /> {connectionError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-w-md mx-auto p-6 bg-white shadow-xl rounded-xl">
       <div className="text-center mb-6 border-b border-slate-100 pb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 rounded-full mb-4">
          <Bell className="w-8 h-8 text-purple-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">Parent Station</h2>
        <div className="flex items-center justify-center gap-2 mt-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
          <p className="text-sm text-slate-500">
            {isConnected ? 'Linked to Baby Station' : 'Disconnected'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6 bg-slate-50 p-4 rounded-lg">
        <div className="flex items-center gap-3">
          {autoPlay ? <Volume2 className="text-slate-700" /> : <VolumeX className="text-slate-400" />}
          <div>
            <p className="font-medium text-slate-700">Auto-Stream</p>
            <p className="text-xs text-slate-500">Play sounds automatically</p>
          </div>
        </div>
        <button 
          onClick={() => setAutoPlay(!autoPlay)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${autoPlay ? 'bg-purple-600' : 'bg-slate-300'}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoPlay ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 mb-4 text-sm font-semibold text-slate-500 uppercase tracking-wide">
          <History className="w-4 h-4" />
          Alert History
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
          {events.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-400">
              <Radio className="w-12 h-12 mb-2 opacity-20" />
              <p>No alerts yet.</p>
              <p className="text-xs">Waiting for events...</p>
            </div>
          ) : (
            events.map((evt) => (
              <div key={evt.id} className="bg-red-50 border border-red-100 p-4 rounded-lg animate-fade-in hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-red-500"></span>
                    <span className="font-bold text-slate-800">Cry Detected</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-3">
                   <div className="text-xs text-red-600 font-medium bg-red-100 px-2 py-1 rounded">
                     {Math.round(evt.confidence * 100)}% Confidence
                   </div>
                   <button 
                    onClick={() => playBase64Audio(evt.audioBase64)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-700 text-sm font-medium rounded border border-slate-200 hover:bg-slate-50 active:bg-slate-100"
                   >
                     <Volume2 className="w-4 h-4" />
                     Play Clip
                   </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
