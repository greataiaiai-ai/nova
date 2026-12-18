import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { db } from '../lib/firebase';
import { startRingtone } from '../lib/sounds';
import type { CallSessionDoc, PublicUserProfile, VideoQuality } from '../types/nova';
import { UserAvatar } from './UserAvatar';

interface CallOverlayProps {
  callSession: CallSessionDoc;
  currentUid: string;
  peerUser: PublicUserProfile | undefined;
  ringtoneEnabled: boolean;
  videoQuality: VideoQuality;
  onClose: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],
};

export function CallOverlay({
  callSession,
  currentUid,
  peerUser,
  ringtoneEnabled,
  videoQuality,
  onClose,
}: CallOverlayProps) {
  const isCaller = callSession.callerId === currentUid;
  const [liveSession, setLiveSession] = useState<CallSessionDoc>(callSession);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(callSession.callType === 'audio');
  const [mediaError, setMediaError] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const appliedAnswerRef = useRef(false);
  const initializedCallerRef = useRef(false);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const calleeUnsubRef = useRef<(() => void) | null>(null);

  const cleanupMedia = () => {
    if (calleeUnsubRef.current) {
      calleeUnsubRef.current();
      calleeUnsubRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  // Ringtone while status === 'ringing'
  useEffect(() => {
    if (liveSession.status !== 'ringing') return;
    return startRingtone(ringtoneEnabled);
  }, [liveSession.status, ringtoneEnabled]);

  // Call duration timer when active
  useEffect(() => {
    if (liveSession.status !== 'active') return;
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveSession.status]);

  // Subscribe to call document updates
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'calls', callSession.id), (snap) => {
      if (!snap.exists()) return;
      const updated = snap.data() as CallSessionDoc;
      setLiveSession(updated);

      if (
        updated.status === 'ended' ||
        updated.status === 'declined' ||
        updated.status === 'missed'
      ) {
        cleanupMedia();
        window.setTimeout(onClose, 900);
      }
    });
    return () => {
      unsub();
    };
  }, [callSession.id, onClose]);

  const attachStreamsToElements = () => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
    }
  };

  const setupPeerConnection = async (role: 'caller' | 'callee') => {
    const constraints: MediaStreamConstraints = {
      audio: true,
      video:
        callSession.callType === 'video'
          ? videoQuality === 'hd'
            ? { width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 640 }, height: { ideal: 480 } }
          : false,
    };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        setCamOff(true);
      } catch {
        setMediaError('Не удалось получить доступ к микрофону или камере.');
        throw new Error('Media access denied');
      }
    }

    localStreamRef.current = stream;
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        remoteStream.addTrack(track);
      });
      attachStreamsToElements();
    };

    const candidateSubcollection =
      role === 'caller' ? 'callerCandidates' : 'calleeCandidates';

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      const json = event.candidate.toJSON();
      void addDoc(collection(db, `calls/${callSession.id}/${candidateSubcollection}`), {
        senderId: currentUid,
        candidate: (json.candidate || '').slice(0, 2048),
        sdpMid: (json.sdpMid || '').slice(0, 64),
        sdpMLineIndex: typeof json.sdpMLineIndex === 'number' ? json.sdpMLineIndex : 0,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    };

    attachStreamsToElements();
    return pc;
  };

  // Caller initialization: create offer & write Firestore call doc atomically
  useEffect(() => {
    if (!isCaller || initializedCallerRef.current) return;
    initializedCallerRef.current = true;
    let unsubCandidates = () => {};

    const startOutgoing = async () => {
      try {
        const pc = await setupPeerConnection('caller');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await setDoc(doc(db, 'calls', callSession.id), {
          id: callSession.id,
          chatId: callSession.chatId,
          callerId: callSession.callerId,
          calleeId: callSession.calleeId,
          callerName: callSession.callerName.slice(0, 64),
          callerAvatar: callSession.callerAvatar.slice(0, 1024),
          callType: callSession.callType,
          status: 'ringing',
          offerType: offer.type || 'offer',
          offerSdp: (offer.sdp || '').slice(0, 32768),
          answerType: '',
          answerSdp: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        unsubCandidates = onSnapshot(
          collection(db, `calls/${callSession.id}/calleeCandidates`),
          (snap) => {
            snap.docChanges().forEach((change) => {
              if (change.type === 'added') {
                const data = change.doc.data() as {
                  candidate: string;
                  sdpMid: string;
                  sdpMLineIndex: number;
                };
                if (!data.candidate) return;
                const cand: RTCIceCandidateInit = {
                  candidate: data.candidate,
                  sdpMid: data.sdpMid || null,
                  sdpMLineIndex: data.sdpMLineIndex,
                };
                if (pc.remoteDescription) {
                  void pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                } else {
                  pendingIceRef.current.push(cand);
                }
              }
            });
          }
        );
      } catch (err) {
        if (!mediaError) {
          setMediaError(
            err instanceof Error ? err.message : 'Не удалось инициировать звонок.'
          );
        }
      }
    };

    void startOutgoing();
    return () => {
      unsubCandidates();
      cleanupMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCaller, callSession.id]);

  // Apply answer when callee accepts
  useEffect(() => {
    if (!isCaller) return;
    const pc = pcRef.current;
    if (!pc || appliedAnswerRef.current) return;
    if (liveSession.status === 'active' && liveSession.answerSdp) {
      appliedAnswerRef.current = true;
      void pc
        .setRemoteDescription(
          new RTCSessionDescription({
            type: (liveSession.answerType || 'answer') as RTCSdpType,
            sdp: liveSession.answerSdp,
          })
        )
        .then(async () => {
          for (const cand of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current = [];
        })
        .catch(() => {});
    }
  }, [isCaller, liveSession.status, liveSession.answerSdp, liveSession.answerType]);

  // Callee accepts call
  const handleAcceptCall = async () => {
    try {
      const pc = await setupPeerConnection('callee');
      await pc.setRemoteDescription(
        new RTCSessionDescription({
          type: (liveSession.offerType || 'offer') as RTCSdpType,
          sdp: liveSession.offerSdp,
        })
      );

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'calls', callSession.id), {
        status: 'active',
        answerType: answer.type || 'answer',
        answerSdp: (answer.sdp || '').slice(0, 32768),
        updatedAt: serverTimestamp(),
      });

      calleeUnsubRef.current = onSnapshot(
        collection(db, `calls/${callSession.id}/callerCandidates`),
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              const data = change.doc.data() as {
                candidate: string;
                sdpMid: string;
                sdpMLineIndex: number;
              };
              if (data.candidate) {
                void pc
                  .addIceCandidate(
                    new RTCIceCandidate({
                      candidate: data.candidate,
                      sdpMid: data.sdpMid || null,
                      sdpMLineIndex: data.sdpMLineIndex,
                    })
                  )
                  .catch(() => {});
              }
            }
          });
        }
      );
    } catch {
      // Error surfaced
    }
  };

  const handleEndOrDecline = async (nextStatus: 'ended' | 'declined') => {
    cleanupMedia();
    try {
      await updateDoc(doc(db, 'calls', callSession.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Already ended
    }
    onClose();
  };

  const toggleMic = () => {
    if (!localStreamRef.current) return;
    const next = !micMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    const next = !camOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  };

  const displayPeerName = isCaller
    ? peerUser?.username || 'Собеседник'
    : callSession.callerName;
  const displayPeerAvatar = isCaller ? peerUser?.avatarUrl : callSession.callerAvatar;

  const formattedTimer = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(
    elapsedSec % 60
  ).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#090711]/95 backdrop-blur-xl flex flex-col items-center justify-between p-6">
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Top Status */}
      <div className="text-center space-y-1 pt-4">
        <p className="text-xs font-medium text-[#C084FC]">
          {callSession.callType === 'video' ? 'Видеозвонок NOVA' : 'Голосовой звонок NOVA'}
        </p>
        <h2 className="font-display text-2xl font-bold text-white">{displayPeerName}</h2>
        <p className="text-sm font-mono-num text-[#A69EC2]">
          {liveSession.status === 'ringing'
            ? isCaller
              ? 'Вызов...'
              : 'Входящий звонок...'
            : liveSession.status === 'active'
              ? formattedTimer
              : liveSession.status === 'declined'
                ? 'Звонок отклонён'
                : 'Звонок завершён'}
        </p>
      </div>

      {/* Video / Avatar Stage */}
      <div className="relative w-full max-w-3xl flex-1 my-6 rounded-3xl overflow-hidden bg-[#120D22] border border-white/10 flex items-center justify-center">
        {callSession.callType === 'video' && liveSession.status === 'active' ? (
          <>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-4 right-4 w-32 sm:w-44 aspect-video rounded-2xl object-cover border border-white/20 shadow-xl bg-black"
            />
          </>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-[#9147FF]/35 to-[#FF55C8]/35 blur-xl animate-pulse" />
              <UserAvatar name={displayPeerName} avatarUrl={displayPeerAvatar} size="xl" />
            </div>
            {mediaError && <p className="text-xs text-rose-300 text-center max-w-xs">{mediaError}</p>}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 pb-4">
        {!isCaller && liveSession.status === 'ringing' ? (
          <>
            <button
              type="button"
              onClick={() => void handleEndOrDecline('declined')}
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
              title="Отклонить"
              aria-label="Отклонить звонок"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => void handleAcceptCall()}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
              title="Принять"
              aria-label="Принять звонок"
            >
              <Phone className="w-6 h-6" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMic}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                micMuted
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                  : 'bg-white/10 hover:bg-white/15 text-white'
              }`}
              title={micMuted ? 'Включить микрофон' : 'Выключить микрофон'}
            >
              {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {callSession.callType === 'video' && (
              <button
                type="button"
                onClick={toggleCamera}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  camOff
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                    : 'bg-white/10 hover:bg-white/15 text-white'
                }`}
                title={camOff ? 'Включить камеру' : 'Выключить камеру'}
              >
                {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleEndOrDecline('ended')}
              className="w-16 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
              title="Завершить звонок"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
