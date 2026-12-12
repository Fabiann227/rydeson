'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { callApi } from '@/components/client-api';
import { clockTime } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import type { AttendanceKind, PhotoMarker } from '@/domain/people';
import { formatMessage } from '@/messages';
import type { AttendanceResponse } from '../schema';

/**
 * Absensi, the capture panel (04-ui-plan.md 13.8; FR-53, FR-54, NFR-15).
 *
 * **What this component does with the camera, exhaustively:** it asks for a `MediaStream`,
 * assigns it to `video.srcObject` so the browser paints a preview, and later calls `stop()`
 * on every track. There is no `<canvas>` in this file, no `drawImage`, no `toDataURL`, no
 * `ImageCapture`, no `createObjectURL`, and no `FormData`. **No frame is ever read**, so
 * there is nothing that could be sent — which is a stronger guarantee than discarding a
 * captured frame, and is why "zero bytes of camera image data reach the server" is provable
 * by reading this file (architecture 10.4 item 2, open issue 4).
 *
 * The request body is `{ id, kind, photoMarker }` and the schema behind it is a
 * `strictObject` with those three properties, so an extra key would be refused with 422
 * rather than ignored.
 *
 * "Catat tanpa foto" is present from the start, not only after a failure: nobody has to
 * provoke a permission prompt in order to record their attendance (plan 13.8 item 4).
 */
export function AttendanceCapture({
  nextKind,
  branchId,
}: {
  /** What the shift still admits, from the server (FR-53). */
  nextKind: AttendanceKind;
  /** The branch of the session; the server takes it from the session either way. */
  branchId: string;
}) {
  const messages = useMessages();
  const text = messages.attendance;
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordId = useRef<string | null>(null);
  const withoutPhotoRef = useRef<HTMLButtonElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  /** Stops every track. Called by "Tutup kamera", after recording, and on unmount. */
  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }

  // A camera left running after the visitor navigates away would keep the device's light on.
  useEffect(() => closeCamera, []);

  async function openCamera() {
    setFormError(null);
    setSaved(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      setCameraOpen(true);
      setCameraFailed(false);
      // The element exists only once `cameraOpen` is true, so the stream is attached on the
      // next paint rather than here.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      // Permission refused, no device, or a browser without `mediaDevices` (FR-53).
      setCameraFailed(true);
      setCameraOpen(false);
      withoutPhotoRef.current?.focus();
    }
  }

  async function record(photoMarker: PhotoMarker) {
    recordId.current ??= crypto.randomUUID();
    setSaving(true);
    setFormError(null);
    const result = await callApi<AttendanceResponse>('POST', '/api/v1/attendance', {
      id: recordId.current,
      branchId,
      kind: nextKind,
      photoMarker,
    });
    setSaving(false);
    closeCamera();
    if (result.ok) {
      recordId.current = null;
      setSaved(
        formatMessage(text.recorded, {
          time: clockTime(result.data.record.recordedAt),
          marker: messages.photoMarkers[result.data.record.photoMarker],
        }),
      );
      router.refresh();
      return;
    }
    // A refused clock-in is a state of the shift, not a field error: the server's message
    // states the time of the one already recorded (FR-53).
    recordId.current = null;
    setFormError(result.error.message || messages.common.saveFailed);
    router.refresh();
  }

  const simulatedLabel = nextKind === 'clock_in' ? text.recordWithPhoto : text.recordWithPhotoOut;
  const plainLabel = nextKind === 'clock_in' ? text.recordWithoutPhoto : text.recordWithoutPhotoOut;

  return (
    <div className="space-y-4">
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      {/* The statement comes before any permission prompt can be triggered (plan 13.8 item 2). */}
      <p className="notice notice-sim max-w-prose">{text.simulationNotice}</p>

      {cameraOpen ? (
        <div className="space-y-3">
          <video
            ref={videoRef}
            aria-label={text.previewLabel}
            autoPlay
            muted
            playsInline
            className="border-photo-frame bg-surface rounded-card aspect-square w-full max-w-sm border-4 object-cover"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={saving}
              onClick={() => void record('foto_simulasi')}
            >
              {saving ? messages.common.saving : simulatedLabel}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              disabled={saving}
              onClick={closeCamera}
            >
              {text.closeCamera}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={saving}
          onClick={() => void openCamera()}
        >
          {text.openCamera}
        </button>
      )}

      {cameraFailed ? (
        <p role="alert" className="notice notice-warning max-w-prose">
          {text.cameraDenied}
        </p>
      ) : null}

      <div>
        <button
          ref={withoutPhotoRef}
          type="button"
          className="btn btn-outline btn-lg"
          disabled={saving}
          onClick={() => void record('tanpa_foto')}
        >
          {saving ? messages.common.saving : plainLabel}
        </button>
      </div>
    </div>
  );
}
