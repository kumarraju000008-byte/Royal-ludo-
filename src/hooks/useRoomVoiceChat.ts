import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';

export interface VoicePeer {
  uid: string;
  displayName: string;
  isMuted: boolean;
}

interface UseRoomVoiceChatOptions {
  roomId: string;
  roomReady: boolean;
  uid: string | null;
  displayName: string;
  emailVerified: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useRoomVoiceChat({
  roomId,
  roomReady,
  uid,
  displayName,
  emailVerified,
}: UseRoomVoiceChatOptions) {
  const [inVoice, setInVoice] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [peers, setPeers] = useState<VoicePeer[]>([]);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const activeRoomRef = useRef<string>(roomId);

  const cleanupPeerConnection = useCallback((remoteUid: string) => {
    const pc = peerConnectionsRef.current.get(remoteUid);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
      peerConnectionsRef.current.delete(remoteUid);
    }
    pendingCandidatesRef.current.delete(remoteUid);
    const audioEl = audioElsRef.current.get(remoteUid);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
      audioElsRef.current.delete(remoteUid);
    }
  }, []);

  const leaveVoice = useCallback(async () => {
    const currentRoom = activeRoomRef.current;
    setInVoice(false);
    setIsMicMuted(false);

    for (const remoteUid of Array.from(peerConnectionsRef.current.keys())) {
      cleanupPeerConnection(remoteUid);
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (uid && currentRoom) {
      try {
        await deleteDoc(doc(db, 'rooms', currentRoom, 'voicePeers', uid));
      } catch {
        // Ignore cleanup failures on disconnect
      }
    }
  }, [cleanupPeerConnection, uid]);

  // Leave voice automatically if room changes or user signs out
  useEffect(() => {
    if (activeRoomRef.current !== roomId) {
      if (inVoice) {
        void leaveVoice();
      }
      activeRoomRef.current = roomId;
    }
  }, [inVoice, leaveVoice, roomId]);

  useEffect(() => {
    return () => {
      for (const remoteUid of Array.from(peerConnectionsRef.current.keys())) {
        cleanupPeerConnection(remoteUid);
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [cleanupPeerConnection]);

  const sendSignal = useCallback(
    async (toUid: string, signalType: 'offer' | 'answer' | 'ice', payloadObj: unknown) => {
      if (!uid || !emailVerified) return;
      const payload = JSON.stringify(payloadObj);
      if (payload.length > 12000) return;

      try {
        await addDoc(collection(db, 'rooms', roomId, 'voiceSignals'), {
          roomId,
          fromUid: uid,
          toUid,
          signalType,
          payload,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/voiceSignals`);
      }
    },
    [emailVerified, roomId, uid]
  );

  const createPeerConnection = useCallback(
    (remoteUid: string) => {
      const existing = peerConnectionsRef.current.get(remoteUid);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnectionsRef.current.set(remoteUid, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(remoteUid, 'ice', event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        let audio = audioElsRef.current.get(remoteUid);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audioElsRef.current.set(remoteUid, audio);
        }
        const [stream] = event.streams;
        if (stream) {
          audio.srcObject = stream;
          void audio.play().catch(() => {
            // Autoplay fallback
          });
        }
      };

      return pc;
    },
    [sendSignal]
  );

  const flushPendingCandidates = useCallback(async (remoteUid: string, pc: RTCPeerConnection) => {
    const queued = pendingCandidatesRef.current.get(remoteUid);
    if (!queued || queued.length === 0) return;
    pendingCandidatesRef.current.delete(remoteUid);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidate
      }
    }
  }, []);

  // Listen to active voice peers in the room
  useEffect(() => {
    if (!uid || !roomReady) {
      setPeers([]);
      return;
    }

    const path = `rooms/${roomId}/voicePeers`;
    const q = query(collection(db, 'rooms', roomId, 'voicePeers'), limit(20));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: VoicePeer[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Player'),
            isMuted: Boolean(data.isMuted),
          };
        });
        setPeers(list);

        if (!inVoice) return;

        const activeUids = new Set(list.map((p) => p.uid));
        for (const existingPeerUid of Array.from(peerConnectionsRef.current.keys())) {
          if (!activeUids.has(existingPeerUid)) {
            cleanupPeerConnection(existingPeerUid);
          }
        }

        // Lexicographically smaller UID initiates offer
        for (const peer of list) {
          if (peer.uid === uid) continue;
          if (!peerConnectionsRef.current.has(peer.uid) && uid < peer.uid) {
            const pc = createPeerConnection(peer.uid);
            void (async () => {
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await sendSignal(peer.uid, 'offer', offer);
              } catch {
                // Ignore transient offer failure
              }
            })();
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [cleanupPeerConnection, createPeerConnection, inVoice, roomId, roomReady, sendSignal, uid]);

  // Listen to incoming WebRTC signals addressed to this user
  useEffect(() => {
    if (!inVoice || !uid || !roomReady) return;

    const path = `rooms/${roomId}/voiceSignals`;
    const q = query(
      collection(db, 'rooms', roomId, 'voiceSignals'),
      where('toUid', '==', uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        snapshot.docs.forEach((docSnap) => {
          if (processedSignalsRef.current.has(docSnap.id)) return;
          processedSignalsRef.current.add(docSnap.id);

          const data = docSnap.data();
          const fromUid = String(data.fromUid || '');
          const signalType = String(data.signalType || '');
          const rawPayload = String(data.payload || '');

          void (async () => {
            try {
              const parsed = JSON.parse(rawPayload);
              const pc = createPeerConnection(fromUid);

              if (signalType === 'offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                await flushPendingCandidates(fromUid, pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await sendSignal(fromUid, 'answer', answer);
              } else if (signalType === 'answer') {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                  await flushPendingCandidates(fromUid, pc);
                }
              } else if (signalType === 'ice') {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(parsed));
                } else {
                  const queue = pendingCandidatesRef.current.get(fromUid) ?? [];
                  queue.push(parsed as RTCIceCandidateInit);
                  pendingCandidatesRef.current.set(fromUid, queue);
                }
              }
            } catch {
              // Ignore malformed signal
            } finally {
              void deleteDoc(doc(db, 'rooms', roomId, 'voiceSignals', docSnap.id)).catch(() => {});
            }
          })();
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [createPeerConnection, flushPendingCandidates, inVoice, roomId, roomReady, sendSignal, uid]);

  const joinVoice = async () => {
    if (!uid || !emailVerified || !roomReady || voiceBusy) return;
    setVoiceBusy(true);
    setVoiceError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      activeRoomRef.current = roomId;

      const safeName = displayName.trim().slice(0, 40) || 'Player';
      await setDoc(doc(db, 'rooms', roomId, 'voicePeers', uid), {
        uid,
        roomId,
        displayName: safeName,
        isMuted: false,
        joinedAt: serverTimestamp(),
      });

      setIsMicMuted(false);
      setInVoice(true);
    } catch (err) {
      setVoiceError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow mic access to talk.'
          : 'Could not start microphone for voice chat.'
      );
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    } finally {
      setVoiceBusy(false);
    }
  };

  const toggleMicMute = async () => {
    if (!inVoice || !uid || !localStreamRef.current) return;
    const nextMuted = !isMicMuted;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMicMuted(nextMuted);

    try {
      await updateDoc(doc(db, 'rooms', roomId, 'voicePeers', uid), {
        isMuted: nextMuted,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/voicePeers/${uid}`);
    }
  };

  return {
    inVoice,
    isMicMuted,
    voiceBusy,
    voiceError,
    peers,
    joinVoice,
    leaveVoice,
    toggleMicMute,
  };
}
