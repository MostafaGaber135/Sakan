'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, SendHorizontal, Trash2 } from 'lucide-react';
import { formatDuration } from '@/lib/chat-media';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** Safari records MP4, the others WebM/Opus; the first one the browser supports wins. */
const RECORDING_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
const MAX_RECORDING_MS = 15 * 60 * 1000;
const TICK_MS = 250;

export type VoiceNote = { file: File; durationMs: number };

function supportedType() {
  return RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

type Recording = {
  recorder: MediaRecorder;
  stream: MediaStream;
  startedAt: number;
  chunks: Blob[];
};

function stopTracks(recording: Recording) {
  recording.stream.getTracks().forEach((track) => track.stop());
}

/** Starts recording on press; while recording, replaces the composer with a timer, cancel and send. */
export function VoiceRecorder({
  disabled,
  onRecorded,
  onRecordingChange,
}: {
  disabled: boolean;
  onRecorded: (note: VoiceNote) => void;
  onRecordingChange: (recording: boolean) => void;
}) {
  const text = useDictionary().chat.media;
  const showToast = useToast();
  const recordingRef = useRef<Recording | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);

  useEffect(
    () => () => {
      const current = recordingRef.current;
      if (current) {
        current.recorder.onstop = null;
        current.recorder.stop();
        stopTracks(current);
      }
    },
    [],
  );

  useEffect(() => {
    if (elapsedMs === null) {
      return;
    }
    const timer = window.setInterval(() => {
      const current = recordingRef.current;
      if (!current) {
        return;
      }
      const elapsed = Date.now() - current.startedAt;
      setElapsedMs(elapsed);
      if (elapsed >= MAX_RECORDING_MS) {
        finish(true);
      }
    }, TICK_MS);
    return () => window.clearInterval(timer);
  });

  function finish(keep: boolean) {
    const current = recordingRef.current;
    if (!current) {
      return;
    }
    recordingRef.current = null;
    const durationMs = Date.now() - current.startedAt;
    current.recorder.onstop = () => {
      stopTracks(current);
      if (keep && current.chunks.length > 0) {
        const type = current.recorder.mimeType || 'audio/webm';
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(current.chunks, { type });
        onRecorded({ file: new File([blob], `voice.${extension}`, { type }), durationMs });
      }
    };
    current.recorder.stop();
    setElapsedMs(null);
    onRecordingChange(false);
  }

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = supportedType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const recording = { recorder, stream, startedAt: Date.now(), chunks: [] as Blob[] };
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recording.chunks.push(event.data);
        }
      };
      recorder.start();
      recordingRef.current = recording;
      setElapsedMs(0);
      onRecordingChange(true);
    } catch {
      showToast({ tone: 'danger', title: text.microphoneBlocked });
    }
  }

  if (elapsedMs === null) {
    return (
      <Button
        type="button"
        variant="primary"
        icon={Mic}
        iconOnly
        disabled={disabled}
        aria-label={text.record}
        title={text.record}
        onClick={start}
      />
    );
  }

  return (
    <div className="flex flex-1 items-center gap-2" role="status" aria-label={text.recording}>
      <Button
        type="button"
        variant="ghost"
        icon={Trash2}
        iconOnly
        aria-label={text.cancelRecording}
        onClick={() => finish(false)}
      />
      <span className="flex flex-1 items-center gap-2 text-sm">
        <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-danger" />
        <span className="tabular-nums">{formatDuration(elapsedMs)}</span>
      </span>
      <Button
        type="button"
        variant="primary"
        icon={SendHorizontal}
        iconOnly
        aria-label={text.stopAndSend}
        className="icon-flip"
        onClick={() => finish(true)}
      />
    </div>
  );
}
