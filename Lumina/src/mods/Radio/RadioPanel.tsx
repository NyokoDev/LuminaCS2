import React, { useEffect, useState } from "react";
import { Portal } from "cs2/ui";
import { bindValue, trigger, useValue } from "cs2/api";
import "./RadioPanel.scss";

const group = "Lumina";
const tracks$ = bindValue<string[]>(group, "RadioTracks", []);
const index$ = bindValue<number>(group, "RadioIndex", -1);
const state$ = bindValue<string>(group, "RadioState", "Stopped");
const volume$ = bindValue<number>(group, "RadioVolume", 0.35);
const elapsed$ = bindValue<number>(group, "RadioElapsed", 0);
const duration$ = bindValue<number>(group, "RadioDuration", 0);
const error$ = bindValue<string>(group, "RadioError", "");

const overlayStorageKey = "lumina.radio.showNowPlaying";
let overlayVisible = true;
try {
    overlayVisible = window.localStorage.getItem(overlayStorageKey) !== "false";
} catch {}
const overlayListeners = new Set<(visible: boolean) => void>();

function setOverlayVisible(visible: boolean) {
    overlayVisible = visible;
    try {
        window.localStorage.setItem(overlayStorageKey, String(visible));
    } catch {}
    overlayListeners.forEach(listener => listener(visible));
}

function useOverlayVisible() {
    const [visible, setVisible] = useState(overlayVisible);
    useEffect(() => {
        overlayListeners.add(setVisible);
        setVisible(overlayVisible);
        return () => { overlayListeners.delete(setVisible); };
    }, []);
    return visible;
}

export function RadioNowPlayingOverlay() {
    const visible = useOverlayVisible();
    const tracks = useValue(tracks$);
    const index = useValue(index$);
    const state = useValue(state$);
    const title = Array.isArray(tracks) ? tracks[index] : undefined;

    if (!visible || state !== "Playing" || !title) return null;

    return <Portal>
        <div aria-live="polite" style={{
            position: "absolute",
            left: "110rem",
            bottom: "70rem",
            maxWidth: "65%",
            color: "#ffffff",
            fontFamily: '"Inter Tight", "Noto Sans", sans-serif',
            fontSize: "18rem",
            fontWeight: 500,
            lineHeight: 1.3,
            textShadow: "0 1rem 4rem rgba(0,0,0,.85)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            pointerEvents: "none",
            zIndex: 100
        }}>Now playing {title}</div>
    </Portal>;
}

const clock = (seconds: number) => {
    const n = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
};

export function RadioPanel({ onClose }: { onClose: () => void }) {
    const raw = useValue(tracks$);
    const tracks = Array.isArray(raw) ? raw : [];
    const index = useValue(index$);
    const state = useValue(state$);
    const volume = useValue(volume$) ?? 0.35;
    const elapsed = useValue(elapsed$) ?? 0;
    const duration = useValue(duration$) ?? 0;
    const error = useValue(error$);
    const showOverlay = useOverlayVisible();
    const progress = duration > 0 ? Math.max(0, Math.min(100, elapsed / duration * 100)) : 0;
    const setVolume = (value: number) => trigger(group, "RadioSetVolume", Math.min(1, Math.max(0, value)));

    return <div className="lumina-radio-player" onMouseDown={e => e.stopPropagation()}>
        <div className="lumina-radio-header"><strong>♫ LUMINA RADIO</strong><button type="button" onClick={onClose} aria-label="Close radio">×</button></div>
        <div className="lumina-radio-now">
            <small>{state === "Playing" ? "NOW PLAYING" : state === "Paused" ? "PAUSED" : "READY TO PLAY"}</small>
            <strong>{tracks[index] || "No tracks available"}</strong>
            <span>Lumina • Offline music library</span>
            <div className="lumina-radio-progress"><div style={{ width: progress + "%" }} /></div>
            <div className="lumina-radio-times"><span>{clock(elapsed)}</span><span>{clock(duration)}</span></div>
        </div>
        <div className="lumina-radio-controls">
            <button type="button" disabled={!tracks.length} onClick={() => trigger(group, "RadioPrevious")}>Previous</button>
            <button className="lumina-radio-play" type="button" disabled={!tracks.length} onClick={() => trigger(group, "RadioToggle")}>{state === "Playing" ? "Pause" : "Play"}</button>
            <button type="button" disabled={!tracks.length} onClick={() => trigger(group, "RadioNext")}>Next</button>
            <button type="button" disabled={!tracks.length} onClick={() => trigger(group, "RadioStop")}>Stop</button>
        </div>
        <div className="lumina-radio-volume"><span>Volume</span><button type="button" aria-label="Decrease volume" onClick={() => setVolume(volume - 0.05)}>−</button><div className="lumina-radio-volume-track"><div style={{ width: Math.round(volume * 100) + "%" }} /></div><button type="button" aria-label="Increase volume" onClick={() => setVolume(volume + 0.05)}>+</button><span>{Math.round(volume * 100)}%</span></div>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: "4rem 0 12rem" }}>
            <span>Now playing overlay</span>
            <button type="button" role="switch" aria-checked={showOverlay} title={showOverlay ? "Hide now playing overlay" : "Show now playing overlay"} onClick={() => setOverlayVisible(!showOverlay)}>{showOverlay ? "Hide" : "Show"}</button>
        </div>
        {error && <div className="lumina-radio-error">{error}</div>}
        <div className="lumina-radio-list-heading">PLAYLIST <span>{tracks.length} tracks</span></div>
        <div className="lumina-radio-list">
            {tracks.map((title, i) => <button type="button" key={i} className={index === i ? "selected" : ""} onClick={() => trigger(group, "RadioSelect", i)}><span>{i + 1}.</span><strong>{title}</strong><span>{index === i && state === "Playing" ? "Playing" : "▶"}</span></button>)}
            {!tracks.length && <div className="lumina-radio-empty">No bundled WAV files found.</div>}
        </div>
    </div>;
}
