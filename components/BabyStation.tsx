import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Activity, Wifi, Copy, Check } from 'lucide-react';
import { checkAudioForCry } from '../services/geminiService';
import { blobToBase64 } from '../utils/audioUtils';
import { BroadcastMessage, CryEvent } from '../types';
import AudioVisualizer from './AudioVisualizer';
import Peer, { DataConnection } from 'peerjs';

const VOLUME_THRESHOLD = 20; // 0-255 scale
const RECORDING_DURATION_MS = 4000;
const COOLDOWN_MS = 5000;

export const BabyStation: React.FC = () => {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [status, setStatus] = useState<string>('Initializing...');
  const [logs, setLogs] = useState<string[]>([]);
  const [peerId, setPeerId] = useState<string>('');
  const [connectedPeers, setConnectedPeers] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  
  // Refs for logic consistency
  const isMonitoringRef = useRef(false);
  const isRecordingRef = useRef(false);
  const lastTriggerTimeRef = useRef(0);
  
  // PeerJS refs
  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<DataConnection[]>([]);

  useEffect(() => {
    // Initialize PeerJS
    const peer = new Peer();
    
    peer.on('open', (id) => {
      setPeerId(id);
      setStatus('Ready to pair');
      addLog(`Station ID generated: ${id}`);
    });

    peer.on('connection', (conn) => {
      addLog(`Parent connected: ${conn.peer}`);
      connectionsRef.current.push(conn);
      setConnectedPeers(prev => prev + 1);

      conn.on('close', () => {
        addLog(`Parent disconnected: ${conn.peer}`);
        connectionsRef.current = connectionsRef.current.filter(c => c !== conn);
        setConnectedPeers(prev => prev - 1);
      });
      
      // Send current status
      conn.send({ type: 'STATUS_UPDATE', payload: { isMonitoring: isMonitoringRef.current } });
    });

    peer.on('error', (err) => {
      console.error(err);
      addLog(`Connection error: ${err.type}`);
    });

    peerRef.current = peer;

    return () => {
      peer.destroy();
    };
  }, []);

  // Update ref when state changes
  useEffect(() => {
    isMonitoringRef.current = isMonitoring;
    if (isMonitoring) {
      monitorAudioLevels();
      broadcastToPeers({ type: 'STATUS_UPDATE', payload: { isMonitoring: true } });
    } else {
      broadcastToPeers({ type: 'STATUS_UPDATE', payload: { isMonitoring: false } });
    }
  }, [isMonitoring]);

  const broadcastToPeers = (msg: BroadcastMessage) => {
    connectionsRef.current.forEach(conn => {
      if (conn.open) {
        conn.send(msg);
      }
    });
  };

  const addLog = (msg: string) => {
    setLogs(prev => [new Date().toLocaleTimeString() + ': ' + msg, ...prev].slice(0, 10));
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(peerId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const startMonitoring = async () => {
    try {
      addLog("Requesting mic access...");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });

      streamRef.current = stream;
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      setIsMonitoring(true);
      setStatus('Listening for sounds...');
      addLog("Monitoring started.");
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setStatus('Error: Could not access microphone');
      addLog("Error: Mic access denied.");
    }
  };

  const stopMonitoring = () => {
    // 1. Stop the loop (handled by useEffect -> isMonitoringRef)
    
    // 2. Stop Recorder if active
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      addLog("Recording stopped manually.");
    }

    // 3. Stop Media Tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    // 4. Close Audio Context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    setIsMonitoring(false);
    setStatus('Monitoring stopped');
    addLog("Monitoring stopped.");
  };

  const monitorAudioLevels = () => {
    if (!analyserRef.current) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const checkLevel = () => {
      // CRITICAL: Use Ref for loop condition to avoid stale closures
      if (!isMonitoringRef.current || !analyserRef.current) return;

      analyserRef.current.getByteFrequencyData(dataArray);
      
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;

      const now = Date.now();
      // Check volume threshold
      if (average > VOLUME_THRESHOLD && !isRecordingRef.current && (now - lastTriggerTimeRef.current > COOLDOWN_MS)) {
        triggerRecording();
      }

      requestAnimationFrame(checkLevel);
    };

    checkLevel();
  };

  const triggerRecording = () => {
    if (!streamRef.current) return;

    isRecordingRef.current = true;
    lastTriggerTimeRef.current = Date.now();
    setStatus('Analyzing sound...');
    addLog("Loud noise detected. Analyzing...");

    const mediaRecorder = new MediaRecorder(streamRef.current);
    mediaRecorderRef.current = mediaRecorder;
    const chunks: BlobPart[] = [];

    mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
    
    mediaRecorder.onstop = async () => {
      const blob = new Blob(chunks, { type: 'audio/webm' });
      await processAudio(blob);
      isRecordingRef.current = false;
      // Only reset status if we are still monitoring
      if (isMonitoringRef.current) setStatus('Listening for sounds...');
    };

    mediaRecorder.start();
    
    // Safety timeout to stop recording
    setTimeout(() => {
      if (mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      }
    }, RECORDING_DURATION_MS);
  };

  const processAudio = async (blob: Blob) => {
    try {
      const base64 = await blobToBase64(blob);
      const analysis = await checkAudioForCry(base64);

      if (analysis.isCrying) {
        addLog(`CRY DETECTED! (${Math.round(analysis.confidence * 100)}%)`);
        setStatus(`Alert: Baby Crying!`);
        
        const event: CryEvent = {
          id: Date.now().toString(),
          timestamp: Date.now(),
          confidence: analysis.confidence,
          audioBase64: base64
        };
        
        // Notify Peers
        broadcastToPeers({
          type: 'CRY_DETECTED',
          payload: event
        });
        
      } else {
        addLog(`Sound analyzed: Not crying (${analysis.description || 'Unknown'})`);
      }
    } catch (error) {
      console.error("Processing error", error);
      addLog("Error analyzing audio.");
    }
  };

  return (
    <div className="flex flex-col h-full max-w-md mx-auto p-6 bg-white shadow-xl rounded-xl">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
          <Activity className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">Baby Station</h2>
        
        {/* Peer ID Display */}
        <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Device ID</p>
          <div className="flex items-center justify-center gap-2">
            <code className="font-mono text-lg font-bold text-blue-600 tracking-wider">
              {peerId || 'Generating...'}
            </code>
            <button 
              onClick={copyToClipboard}
              className="p-1.5 hover:bg-slate-200 rounded-full transition-colors"
              title="Copy ID"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-slate-400" />}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {connectedPeers > 0 ? `${connectedPeers} Parent(s) connected` : 'Waiting for parent to connect...'}
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center space-y-6">
        <div className={`relative flex items-center justify-center w-48 h-48 rounded-full border-4 transition-all duration-500 ${isMonitoring ? 'border-blue-500 shadow-[0_0_30px_rgba(59,130,246,0.5)]' : 'border-slate-200'}`}>
          {isMonitoring ? (
            <div className="absolute inset-0 rounded-full bg-blue-50 animate-pulse opacity-50"></div>
          ) : null}
          <button
            onClick={isMonitoring ? stopMonitoring : startMonitoring}
            className={`relative z-10 w-32 h-32 rounded-full flex items-center justify-center transition-colors ${isMonitoring ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-600 hover:bg-blue-700'} text-white shadow-lg`}
          >
            {isMonitoring ? <MicOff className="w-10 h-10" /> : <Mic className="w-10 h-10" />}
          </button>
        </div>
        
        <div className="text-lg font-medium text-slate-700 animate-fade-in text-center h-8">
          {status}
        </div>

        <div className="w-full">
           <AudioVisualizer analyser={analyserRef.current} isActive={isMonitoring} />
        </div>
      </div>

      <div className="mt-8 bg-slate-50 rounded-lg p-4 border border-slate-100">
        <div className="flex items-center gap-2 mb-2 text-sm font-semibold text-slate-500 uppercase tracking-wide">
          <Wifi className="w-4 h-4" />
          Activity Log
        </div>
        <div className="h-32 overflow-y-auto text-sm space-y-1 scrollbar-hide">
          {logs.length === 0 && <p className="text-slate-400 italic">No activity yet...</p>}
          {logs.map((log, i) => (
            <div key={i} className="text-slate-600 truncate">{log}</div>
          ))}
        </div>
      </div>
    </div>
  );
};
