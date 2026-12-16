"use client";

import React, { useRef, useState } from "react";
import { Image as ImageIcon, UploadCloud, Loader2, Trash2 } from "lucide-react";
import { ElementPositionControls } from "./ElementPositionControls";
import { useScoreboardStore, type CustomElementState } from "@/store/useScoreboardStore";
import { uploadCustomImage } from "@/lib/supabase/storage";

interface CustomImageSettingCardProps {
  element: CustomElementState;
  index: number;
}

export default function CustomImageSettingCard({ element, index }: CustomImageSettingCardProps) {
  const updateCustomElement = useScoreboardStore((s) => s.updateCustomElement);
  const deleteCustomElement = useScoreboardStore((s) => s.deleteCustomElement);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Harap upload file gambar (PNG, JPG, WebP).");
      return;
    }

    setIsUploading(true);
    const uploadedUrl = await uploadCustomImage(file, element.id);
    setIsUploading(false);

    if (uploadedUrl) {
      updateCustomElement(element.id, { content: uploadedUrl });
    } else {
      alert("Gagal meng-upload gambar ke Supabase Storage.");
    }
  };

  return (
    <div className="flex flex-col w-full bg-[#1A1A1A]/60 backdrop-blur-xl border border-white/10 rounded-[12px] p-6 shadow-lg space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ImageIcon className="w-5 h-5 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          <h3 className="font-montserrat font-semibold text-base text-white uppercase tracking-wider">
            {element.metadata?.label || `IMAGE #${index + 1}`}
          </h3>
        </div>
      </div>

      <div className="space-y-4 font-poppins">
        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png, image/jpeg, image/webp, image/svg+xml"
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-between w-full px-4 py-3.5 rounded-[8px] bg-[#242424] border border-white/10 hover:border-white/30 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              {isUploading ? (
                <Loader2 className="w-5 h-5 text-cyan-400 animate-spin shrink-0" />
              ) : (
                <UploadCloud className="w-5 h-5 text-zinc-400 group-hover:text-white shrink-0 transition-colors" />
              )}
              <span className="text-sm text-zinc-300 group-hover:text-white truncate">
                {element.content ? "Change Uploaded Image" : "Upload Image"}
              </span>
            </div>
            <span className="text-xs font-medium text-zinc-400 group-hover:text-white uppercase tracking-wider bg-white/5 px-2.5 py-1 rounded">
              browse
            </span>
          </div>

          {element.content && (
            <div className="mt-3 relative w-full h-24 rounded-[8px] bg-[#141414] border border-white/10 overflow-hidden flex items-center justify-center p-2">
              <img src={element.content} alt="Custom Preview" className="max-h-full max-w-full object-contain" />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[13px] font-medium text-white/80 uppercase tracking-wider">
              IMAGE SIZE
            </label>
            <span className="text-xs font-mono text-cyan-400 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-500/30">
              {element.width}px
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={1000}
            value={element.width}
            onChange={(e) => updateCustomElement(element.id, { width: Number(e.target.value) })}
            className="w-full h-2 bg-[#242424] rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[13px] font-medium text-white/80 uppercase tracking-wider">
              ROTATION
            </label>
            <span className="text-xs font-mono text-cyan-400 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-500/30">
              {element.rotation || 0}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={element.rotation || 0}
            onChange={(e) => updateCustomElement(element.id, { rotation: Number(e.target.value) })}
            className="w-full h-2 bg-[#242424] rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        <ElementPositionControls
          label="IMAGE LOCATION"
          x={element.x}
          y={element.y}
          width={element.width}
          align={element.align}
          isLocked={element.isLocked}
          accentColor="#eab308"
          onChangeX={(x) => updateCustomElement(element.id, { x })}
          onChangeY={(y) => updateCustomElement(element.id, { y })}
          onChangeWidth={(width) => updateCustomElement(element.id, { width })}
          onChangeAlign={(align) => updateCustomElement(element.id, { align })}
          onToggleLock={() => updateCustomElement(element.id, { isLocked: !element.isLocked })}
        />

        <button
          type="button"
          onClick={() => deleteCustomElement(element.id)}
          className="w-full py-3 mt-2 rounded-[8px] border border-red-500/40 hover:border-red-500 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium text-sm transition-[color,background-color,border-color,transform] duration-150 cursor-pointer flex items-center justify-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}
