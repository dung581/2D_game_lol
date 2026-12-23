# Audio codec compatibility

All original Ogg Vorbis recordings remain in `public/assets/audio`, byte-for-byte unchanged. Each has a same-name `.m4a` fallback derived from that recording using native FFmpeg AAC-LC (64 kb/s mono or 112 kb/s stereo, original sample rate/channel count, MP4 fast-start metadata). Original source and attribution records continue to apply to their corresponding derived recordings; no new sources are involved.

Audio cue identifiers and cache keys remain Ogg paths. Before fetching or constructing a media player, the audio engine checks codec support without setting a source. Vorbis-capable browsers request only Ogg; AAC-only browsers request only M4A. A genuine Web Audio decode failure may retry AAC once when supported, and a successful retry selects AAC for subsequent cues. HTTP failures and timeouts do not trigger a second codec download. The audio engine accepts both the promise and legacy callback forms of `decodeAudioData`.

When adding a new recording, include its same-name M4A counterpart. For one mono file (replace the input/output paths):

```sh
ffmpeg -i clip.ogg -map 0:a:0 -map_metadata -1 -vn -sn -dn -c:a aac -profile:a aac_low -b:a 64k -movflags +faststart clip.m4a
```

Use 112k for stereo. Check that both files decode, their sample rates and channel counts match, and their decoded PCM durations differ by no more than one or two AAC blocks. The automated asset test checks that each original recording has its corresponding MP4 container; codec tests simulate modern Vorbis, legacy AAC-only WebKit, error fallback and media playback. Real iOS device playback still needs a device test.
