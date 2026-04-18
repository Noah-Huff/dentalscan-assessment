"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { Camera, CheckCircle2, Bell, XCircle } from "lucide-react";
import GuidanceOverlay from "./GuidanceOverlay";
import MessageSidebar from "./MessageSidebar";

/**
 * CHALLENGE: SCAN ENHANCEMENT
 * 
 * Your goal is to improve the User Experience of the Scanning Flow.
 * 1. Implement a Visual Guidance Overlay (e.g., a circle or mouth outline) on the video feed.
 * 2. Add real-time feedback to the user (e.g., "Face not centered", "Move closer").
 * 3. Ensure the UI feels premium and responsive.
 */

type SubmitState = "idle" | "loading" | "done" | "error";

export default function ScanningFlow() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camReady, setCamReady] = useState(false);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentStep,    setCurrentStep]    = useState(0);
  const [submitState,    setSubmitState]    = useState<SubmitState>("idle");
  const [unreadCount,    setUnreadCount]    = useState(0);
  const [scanId,         setScanId]         = useState<string | null>(null);

  const VIEWS = [
    { label: "Front View", instruction: "Smile and look straight at the camera." },
    { label: "Left View", instruction: "Turn your head to the left." },
    { label: "Right View", instruction: "Turn your head to the right." },
    { label: "Upper Teeth", instruction: "Tilt your head back and open wide." },
    { label: "Lower Teeth", instruction: "Tilt your head down and open wide." },
  ];

  // Initialize Camera
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCamReady(true);
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }
    startCamera();
  }, []);

  // Submit all images once the final step is captured
  useEffect(() => {
    if (currentStep !== 5) return;
    setSubmitState("loading");
    fetch("/api/scans", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ images: capturedImages }),
    })
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((data) => { setScanId(data.scan?.id ?? null); setSubmitState("done"); setUnreadCount((n) => n + 1); })
      .catch(() => setSubmitState("error"));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]); // capturedImages is already populated when step hits 5

  const handleCapture = useCallback(() => {
    // Boilerplate logic for capturing a frame from the video feed
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      setCapturedImages((prev) => [...prev, dataUrl]);
      setCurrentStep((prev) => prev + 1);
    }
  }, []);

  return (
    <div className="flex flex-col items-center bg-black min-h-screen text-white">
      {/* Header */}
      <div className="p-4 w-full bg-zinc-900 border-b border-zinc-800 flex justify-between items-center">
        <h1 className="font-bold text-blue-400">DentalScan AI</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setUnreadCount(0)}
            className="relative p-1"
            aria-label={`${unreadCount} unread notifications`}
          >
            <Bell size={18} className={unreadCount > 0 ? "text-blue-400" : "text-zinc-600"} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-500 text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          <span className="text-xs text-zinc-500">Step {Math.min(currentStep + 1, 5)}/5</span>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="relative w-full max-w-md aspect-[3/4] bg-zinc-950 overflow-hidden flex items-center justify-center">
        {currentStep < 5 ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover grayscale opacity-80"
            />
            <div className="absolute inset-0 border-2 border-dashed border-zinc-700 pointer-events-none flex items-center justify-center">
              <span className="text-[10px] text-zinc-500 uppercase tracking-widest">Guidance Placeholder</span>
              <GuidanceOverlay currentStep={currentStep} videoRef={videoRef} />
            </div>
            <div className="absolute bottom-10 left-0 right-0 p-6 bg-gradient-to-t from-black to-transparent text-center">
              <p className="text-sm font-medium">{VIEWS[currentStep].instruction}</p>
            </div>
          </>
        ) : (
          <div className="text-center p-10">
            {submitState === "loading" && (
              <>
                <div className="w-12 h-12 rounded-full border-4 border-blue-500 border-t-transparent animate-spin mx-auto mb-4" />
                <h2 className="text-xl font-bold">Uploading…</h2>
                <p className="text-zinc-400 mt-2">Sending your scan to the clinic.</p>
              </>
            )}
            {submitState === "done" && (
              <>
                <CheckCircle2 size={48} className="text-green-500 mx-auto mb-4" />
                <h2 className="text-xl font-bold">Scan Complete</h2>
                <p className="text-zinc-400 mt-2">Your clinic has been notified.</p>
              </>
            )}
            {submitState === "error" && (
              <>
                <XCircle size={48} className="text-red-500 mx-auto mb-4" />
                <h2 className="text-xl font-bold">Upload Failed</h2>
                <p className="text-zinc-400 mt-2">Please try again.</p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-10 w-full flex justify-center">
        {currentStep < 5 && (
          <button
            onClick={handleCapture}
            className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition-transform"
          >
            <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center">
              <Camera className="text-black" />
            </div>
          </button>
        )}
      </div>

      {/* Thumbnails */}
      <div className="flex gap-2 p-4 overflow-x-auto w-full">
        {VIEWS.map((_, i) => (
          <div
            key={i}
            className={`w-16 h-20 rounded border-2 shrink-0 ${i === currentStep ? "border-blue-500 bg-blue-500/10" : "border-zinc-800"}`}
          >
            {capturedImages[i] ? (
              <img src={capturedImages[i]} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-700">{i + 1}</div>
            )}
          </div>
        ))}
      </div>

      {/* Quick-Message Sidebar */}
      {submitState === "done" && scanId && <MessageSidebar scanId={scanId} />}
    </div>
  );
}
