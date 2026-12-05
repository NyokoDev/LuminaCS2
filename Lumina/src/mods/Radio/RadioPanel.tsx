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
    const elapsed = useValue(elapsed$) ?? 0;
    const duration = useValue(duration$) ?? 0;
    const title = Array.isArray(tracks) ? tracks[index] : undefined;
    const [bounds, setBounds] = useState<{ left: number; top: number; width: number } | null>(null);
    const active = visible;
    const hasTracks = Array.isArray(tracks) && tracks.length > 0;
    const isIdle = state !== "Playing" && state !== "Paused";

    useEffect(() => {
        if (!active) { setBounds(null); return; }
        const update = () => {
            const panels = document.querySelectorAll(".NGXWorkspace.ngx-modern, .Global > .SkyAndFogPanel, .Global > .SSRPanel1, .Global > .Panel");
            const ordered = Array.from(panels).sort((a, b) => Number(a.classList.contains("Panel")) - Number(b.classList.contains("Panel")));
            let next: { left: number; top: number; width: number } | null = null;
            for (let i = 0; i < ordered.length; i++) {
                const panel = ordered[i];
                if (panel.classList.contains("Panel") && panel.classList.contains("PanelHidden")) continue;
                const rect = panel.getBoundingClientRect();
                const style = window.getComputedStyle(panel);
                if (rect.width <= 0 || rect.height <= 0 || style.display === "none" || style.visibility === "hidden") continue;
                const rootFont = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 1;
                const dockHeight = 80 * rootFont;
                const viewportHeight = window.innerHeight;
                const top = rect.bottom + dockHeight <= viewportHeight ? rect.bottom : Math.max(0, rect.top - dockHeight);
                next = { left: rect.left, top, width: rect.width };
                break;
            }
            if (!next) {
                const sidebar = document.querySelector(".Global > .TabsRow");
                if (sidebar) {
                    const rect = sidebar.getBoundingClientRect();
                    const unit = rect.width / 50;
                    if (unit > 0) {
                        const height = 750 * unit;
                        const dockHeight = 80 * unit;
                        next = { left: rect.left + 60 * unit, top: rect.top + height + dockHeight <= window.innerHeight ? rect.top + height : Math.max(0, rect.top - dockHeight), width: 800 * unit };
                    }
                }
            }
            setBounds(previous => previous && next && previous.left === next.left && previous.top === next.top && previous.width === next.width ? previous : next);
        };
        update();
        const timer = window.setInterval(update, 50);
        return () => window.clearInterval(timer);
    }, [active]);

    if (!active || !bounds) return null;
    const progress = duration > 0 ? Math.max(0, Math.min(100, elapsed / duration * 100)) : 0;

    return <Portal>
        <div className="lumina-radio-now-playing-hud" style={{ left: bounds.left + "px", top: bounds.top + "px", width: bounds.width + "px" }} onMouseDown={e => e.stopPropagation()}>
            <div className="lumina-radio-hud-icon">♫</div>
            <div className="lumina-radio-hud-info">
                <small>{isIdle ? "LUMINA RADIO" : state === "Paused" ? "PAUSED · LUMINA RADIO" : "NOW PLAYING · LUMINA RADIO"}</small>
                <strong>{isIdle ? "Nothing playing" : title || "Unknown track"}</strong>
                {isIdle && <small>{hasTracks ? "Press play to start listening" : "No bundled tracks available"}</small>}
            </div>
            <div className="lumina-radio-hud-timeline">
                <span>{clock(isIdle ? 0 : elapsed)}</span>
                <div className="lumina-radio-hud-track"><div style={{ width: (isIdle ? 0 : progress) + "%" }} /></div>
                <span>{clock(isIdle ? 0 : duration)}</span>
            </div>
            <div className="lumina-radio-hud-controls">
                <button type="button" disabled={!hasTracks || isIdle} title="Previous track" aria-label="Previous track" onClick={() => trigger(group, "RadioPrevious")}>|◀</button>
                <button type="button" disabled={!hasTracks} className="lumina-radio-hud-play" title={state === "Playing" ? "Pause" : "Play"} aria-label={state === "Playing" ? "Pause" : "Play"} onClick={() => trigger(group, "RadioToggle")}>{state === "Playing" ? "Ⅱ" : "▶"}</button>
                <button type="button" disabled={!hasTracks} title="Next track" aria-label="Next track" onClick={() => trigger(group, "RadioNext")}>▶|</button>
                <button type="button" title="Hide now playing" aria-label="Hide now playing" onClick={() => setOverlayVisible(false)}>×</button>
            </div>
        </div>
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
