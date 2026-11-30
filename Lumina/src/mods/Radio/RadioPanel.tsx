import React from "react";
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
        {error && <div className="lumina-radio-error">{error}</div>}
        <div className="lumina-radio-list-heading">PLAYLIST <span>{tracks.length} tracks</span></div>
        <div className="lumina-radio-list">
            {tracks.map((title, i) => <button type="button" key={i} className={index === i ? "selected" : ""} onClick={() => trigger(group, "RadioSelect", i)}><span>{i + 1}.</span><strong>{title}</strong><span>{index === i && state === "Playing" ? "Playing" : "▶"}</span></button>)}
            {!tracks.length && <div className="lumina-radio-empty">No bundled WAV files found.</div>}
        </div>
    </div>;
}
