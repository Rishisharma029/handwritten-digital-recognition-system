import React, { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

export default function CameraModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setError("");
    setReady(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera access is not supported in this browser.");
      return undefined;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } } })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          setReady(true);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Camera permission denied.");
      });

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open]);

  if (!open) return null;

  const captureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `camera_scan_${Date.now()}.jpg`, {
            type: "image/jpeg",
          });
          onCapture(file);
          onClose();
        }
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1100,
        background: "rgba(0,0,0,0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      <div className="classic-card" style={{ width: "100%", maxWidth: "600px", overflow: "hidden" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 18px",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-chrome)",
            color: "#ffffff",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: "15px" }}>Capture Handwritten Page</span>
          <button
            onClick={onClose}
            aria-label="Close camera"
            style={{ background: "none", border: "none", color: "#fff", display: "flex" }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: "16px", background: "#000" }}>
          {error ? (
            <div style={{ color: "#f87171", textAlign: "center", padding: "48px 16px" }}>{error}</div>
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ width: "100%", maxHeight: "380px", borderRadius: "8px", display: "block" }}
            />
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            padding: "14px 18px",
            borderTop: "1px solid var(--border)",
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-strong)",
              color: "var(--text-primary)",
              fontWeight: 600,
              fontSize: "13px",
            }}
          >
            Cancel
          </button>
          <button
            onClick={captureSnapshot}
            disabled={!ready || !!error}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 18px",
              borderRadius: "8px",
              border: "none",
              background: "var(--accent)",
              color: "#fff",
              fontWeight: 600,
              fontSize: "13px",
              opacity: !ready || !!error ? 0.5 : 1,
            }}
          >
            <Camera size={15} />
            Capture Photo
          </button>
        </div>
      </div>
    </div>
  );
}
