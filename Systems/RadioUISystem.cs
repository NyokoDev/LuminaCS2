namespace Lumina.Systems
{
    using System;
    using System.IO;
    using System.Linq;
    using Colossal.UI.Binding;
    using UnityEngine;

    internal partial class RadioUISystem : ExtendedUISystemBase
    {
        private const string ResourcePrefix = "Lumina.Radio.Tracks.";
        private static RadioUISystem active;
        private string[] resources = Array.Empty<string>();
        private string[] titles = Array.Empty<string>();
        private GameObject player;
        private AudioSource source;
        private AudioClip clip;
        private int selected = -1;
        private float volume = 0.35f;
        private bool playing;
        private bool paused;
        private bool disposed;
        private string error = "";

        protected override void OnCreate()
        {
            base.OnCreate();
            active = this;
            resources = typeof(RadioUISystem).Assembly.GetManifestResourceNames()
                .Where(name => name.StartsWith(ResourcePrefix, StringComparison.Ordinal) && name.EndsWith(".wav", StringComparison.OrdinalIgnoreCase))
                .OrderBy(name => name, StringComparer.OrdinalIgnoreCase)
                .ToArray();
            titles = resources.Select(name => name.Substring(ResourcePrefix.Length, name.Length - ResourcePrefix.Length - 4)).ToArray();
            selected = titles.Length > 0 ? 0 : -1;

            AddUpdateBinding(new GetterValueBinding<string[]>(Mod.MODUI, "RadioTracks", () => titles, new ArrayWriter<string>()));
            AddUpdateBinding(new GetterValueBinding<int>(Mod.MODUI, "RadioIndex", () => selected));
            AddUpdateBinding(new GetterValueBinding<string>(Mod.MODUI, "RadioState", () => playing ? "Playing" : paused ? "Paused" : "Stopped"));
            AddUpdateBinding(new GetterValueBinding<float>(Mod.MODUI, "RadioVolume", () => volume));
            AddUpdateBinding(new GetterValueBinding<float>(Mod.MODUI, "RadioElapsed", () => source != null && clip != null ? source.time : 0f));
            AddUpdateBinding(new GetterValueBinding<float>(Mod.MODUI, "RadioDuration", () => clip != null ? clip.length : 0f));
            AddUpdateBinding(new GetterValueBinding<string>(Mod.MODUI, "RadioError", () => error));
            AddBinding(new TriggerBinding(Mod.MODUI, "RadioToggle", Toggle));
            AddBinding(new TriggerBinding(Mod.MODUI, "RadioStop", Stop));
            AddBinding(new TriggerBinding(Mod.MODUI, "RadioNext", () => Step(1)));
            AddBinding(new TriggerBinding(Mod.MODUI, "RadioPrevious", () => Step(-1)));
            AddBinding(new TriggerBinding<int>(Mod.MODUI, "RadioSelect", PlayTrack));
            AddBinding(new TriggerBinding<float>(Mod.MODUI, "RadioSetVolume", SetVolume));
        }

        protected override void OnUpdate()
        {
            if (!disposed && playing && source != null && !source.isPlaying)
            {
                Step(1);
            }
            base.OnUpdate();
        }

        private void EnsurePlayer()
        {
            if (source != null) return;
            player = new GameObject("Lumina Radio");
            UnityEngine.Object.DontDestroyOnLoad(player);
            source = player.AddComponent<AudioSource>();
            source.playOnAwake = false;
            source.loop = false;
            source.spatialBlend = 0f;
            source.ignoreListenerPause = true;
            source.volume = volume;
        }

        private void SetVolume(float value)
        {
            if (disposed || float.IsNaN(value) || float.IsInfinity(value)) return;
            volume = Mathf.Clamp01(value);
            if (source != null) source.volume = volume;
        }

        private void Toggle()
        {
            if (disposed) return;
            if (playing && source != null)
            {
                source.Pause();
                playing = false;
                paused = true;
                return;
            }
            if (paused && source != null && clip != null)
            {
                source.UnPause();
                paused = false;
                playing = true;
                return;
            }
            if (selected >= 0) PlayTrack(selected);
        }

        private void Step(int direction)
        {
            if (disposed || titles.Length == 0) return;
            PlayTrack((selected + direction + titles.Length) % titles.Length);
        }

        private void Stop()
        {
            playing = false;
            paused = false;
            if (source != null) source.Stop();
        }

        private void ReleaseClip()
        {
            Stop();
            if (source != null) source.clip = null;
            if (clip != null) UnityEngine.Object.Destroy(clip);
            clip = null;
        }

        private void PlayTrack(int index)
        {
            if (disposed || index < 0 || index >= resources.Length) return;
            ReleaseClip();
            selected = index;
            error = "";
            try
            {
                EnsurePlayer();
                using (Stream stream = typeof(RadioUISystem).Assembly.GetManifestResourceStream(resources[index]))
                {
                    if (stream == null) throw new InvalidDataException("Embedded track not found.");
                    clip = ReadWave(stream, titles[index]);
                }
                source.clip = clip;
                source.Play();
                playing = true;
            }
            catch (Exception ex)
            {
                ReleaseClip();
                error = "Could not play " + titles[index] + ": " + ex.Message;
                Mod.Log.Warn(error);
            }
        }

        private static AudioClip ReadWave(Stream stream, string title)
        {
            using (var reader = new BinaryReader(stream))
            {
                if (new string(reader.ReadChars(4)) != "RIFF") throw new InvalidDataException("Expected RIFF WAV.");
                reader.ReadUInt32();
                if (new string(reader.ReadChars(4)) != "WAVE") throw new InvalidDataException("Expected WAVE format.");
                int channels = 0, sampleRate = 0, bits = 0, format = 0;
                long dataOffset = -1;
                int dataLength = 0;
                while (stream.Position + 8 <= stream.Length)
                {
                    string chunk = new string(reader.ReadChars(4));
                    uint size = reader.ReadUInt32();
                    long start = stream.Position;
                    long end = start + size;
                    if (end > stream.Length) throw new InvalidDataException("Truncated WAV chunk.");
                    if (chunk == "fmt " && size >= 16)
                    {
                        format = reader.ReadUInt16();
                        channels = reader.ReadUInt16();
                        sampleRate = reader.ReadInt32();
                        reader.ReadUInt32();
                        reader.ReadUInt16();
                        bits = reader.ReadUInt16();
                    }
                    else if (chunk == "data")
                    {
                        if (size > 64 * 1024 * 1024) throw new InvalidDataException("Track exceeds 64 MiB PCM limit.");
                        dataOffset = start;
                        dataLength = (int)size;
                    }
                    stream.Position = Math.Min(stream.Length, end + (size & 1u));
                }
                if (format != 1 || bits != 16 || (channels != 1 && channels != 2) || sampleRate < 8000 || sampleRate > 48000 || dataOffset < 0 || dataLength == 0 || dataLength % (2 * channels) != 0)
                    throw new InvalidDataException("Use 16-bit PCM mono or stereo WAV at 8–48 kHz.");
                stream.Position = dataOffset;
                var samples = new float[dataLength / 2];
                for (int i = 0; i < samples.Length; i++) samples[i] = reader.ReadInt16() / 32768f;
                AudioClip result = AudioClip.Create(title, samples.Length / channels, channels, sampleRate, false);
                if (result == null) throw new InvalidDataException("Unity could not create the audio clip.");
                if (!result.SetData(samples, 0))
                {
                    UnityEngine.Object.Destroy(result);
                    throw new InvalidDataException("Unity rejected the audio samples.");
                }
                return result;
            }
        }

        internal static void DisposeActive()
        {
            if (active != null) active.Shutdown();
        }

        private void Shutdown()
        {
            if (disposed) return;
            disposed = true;
            ReleaseClip();
            if (player != null) UnityEngine.Object.Destroy(player);
            player = null;
            source = null;
        }

        protected override void OnDestroy()
        {
            Shutdown();
            if (ReferenceEquals(active, this)) active = null;
            base.OnDestroy();
        }
    }
}
