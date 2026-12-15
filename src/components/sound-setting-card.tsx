"use client";

import { useSyncExternalStore } from "react";
import {
  CHECK_SOUND_OPTIONS,
  getCheckSoundPref,
  getServerCheckSoundPref,
  playCheckSound,
  subscribeCheckSoundPref,
  updateCheckSoundPref,
} from "@/lib/sound";

export function SoundSettingCard() {
  const pref = useSyncExternalStore(
    subscribeCheckSoundPref,
    getCheckSoundPref,
    getServerCheckSoundPref,
  );

  return (
    <div
      data-testid="sound-setting-card"
      className="rounded-xl border border-[var(--line)] bg-white px-3.5 py-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-black text-[var(--ink)]">打包打勾音效</p>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-soft)]">
            {pref.enabled ? "打勾完成時播放提示音，點下方可試聽切換" : "目前靜音，開啟後打勾會播放輕快提示音"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pref.enabled}
          aria-label="切換打包打勾音效"
          data-testid="sound-toggle"
          onClick={() => {
            const nextEnabled = !pref.enabled;
            updateCheckSoundPref({ enabled: nextEnabled });
            if (nextEnabled) {
              playCheckSound(pref.soundId);
            }
          }}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
            pref.enabled ? "bg-[var(--accent)]" : "bg-[#cfd8d4]"
          }`}
        >
          <span
            className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
              pref.enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {pref.enabled ? (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="選擇打勾音效款式">
          {CHECK_SOUND_OPTIONS.map((opt) => {
            const selected = pref.soundId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-testid={`sound-option-${opt.id}`}
                onClick={() => {
                  updateCheckSoundPref({ enabled: true, soundId: opt.id });
                  playCheckSound(opt.id);
                }}
                className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center transition active:scale-95 ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                    : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-soft)] hover:border-[var(--accent)]/50"
                }`}
              >
                <span className="text-[11.5px] font-extrabold">{opt.label}</span>
                <span className="mt-0.5 text-[10px] font-medium opacity-80">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
