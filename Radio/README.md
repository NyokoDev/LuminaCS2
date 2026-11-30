# Lumina Radio

The radio is available through the music-note button in classic Lumina and the Radio button in Lumina NGX. Both interfaces control the same Unity AudioSource. Playback continues while either interface is closed, including while the simulation is paused. It stops on system destruction or mod disposal. Tracks advance automatically and wrap around the playlist. Volume is independent of Lumina visual settings and is reset on a new game world; global game audio may still affect output.

## Bundle your music

Place music you own or are licensed to redistribute in `Radio/Tracks/`, using a descriptive filename (without the artist/title separator restrictions of a manifest). Every lowercase `.wav` file in that directory is embedded into Lumina.dll by the project file and automatically listed alphabetically in game. No separate downloads, media player or internet connection are required.

Supported format: uncompressed RIFF WAV, signed 16-bit PCM, mono or stereo, 8–48 kHz, up to 64 MiB of PCM data per track. Only the active track is decoded. Remove unwanted tracks and rebuild/publish Lumina as usual. For other audio formats, convert to PCM WAV before building, for example:

```sh
ffmpeg -i input.mp3 -ac 2 -ar 44100 -c:a pcm_s16le "Radio/Tracks/Artist - Title.wav"
```

## Included demo music

Golden Hour, Midnight Grid and Neon Transit are short original computer-synthesized instrumental demos created for this feature (approximately 15–19 seconds each). They contain no samples or recordings from existing songs. These three demo recordings may be reused, modified and redistributed without restriction. Replace them with longer properly licensed songs for a full radio station.

## In-game validation

- Open classic Lumina, select Radio, play a track and close the panel; audio should continue.
- Switch to NGX and open Radio; the current track, elapsed time and volume should match.
- Pause/resume, previous/next, stop, direct selection and automatic wraparound should work.
- Pause simulation, close/reopen interfaces, and exit the city; check that the audio remains single-instance and stops when its world is destroyed.
- Rebuild after adding a valid WAV; check that the track appears, and that an invalid WAV shows an error without crashing.
