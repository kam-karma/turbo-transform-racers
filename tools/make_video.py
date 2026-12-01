"""CrazyGames preview video: the cover, then real-time gameplay clips joined by short crossfades.

Frames are 30 fps JPGs recorded frame by frame (no speed-up). Silent H.264, yuv420p, faststart.

Usage: python tools/make_video.py <out.mp4> <W>x<H> <cover.png> <clip> [<clip> ...]
  clip = <frames dir>/<prefix>:<first>-<last>   (frame numbers, inclusive)
"""
import subprocess
import sys

FPS = 30
COVER_S = 1.0
FADE_S = 0.35


def main() -> None:
    out, size, cover, *clips = sys.argv[1:]
    w, h = (int(v) for v in size.split('x'))
    args = ['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', str(FPS), '-t', f'{COVER_S + FADE_S}', '-i', cover]
    lengths = [COVER_S + FADE_S]
    counts: list[int] = []
    for c in clips:
        pattern, rng = c.rsplit(':', 1)
        a, b = (int(v) for v in rng.split('-'))
        args += ['-framerate', str(FPS), '-start_number', str(a), '-i', f'{pattern}%04d.jpg']
        counts.append(b - a + 1)
        lengths.append((b - a + 1) / FPS)
    scale = f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,fps={FPS},format=yuv420p'
    parts = [f'[0:v]{scale}[v0]'] + [f'[{i}:v]trim=end_frame={counts[i - 1]},setpts=PTS-STARTPTS,{scale}[v{i}]' for i in range(1, len(lengths))]
    prev, total = 'v0', lengths[0]
    for i in range(1, len(lengths)):
        offset = total - FADE_S
        parts.append(f'[{prev}][v{i}]xfade=transition=fade:duration={FADE_S}:offset={offset:.3f}[x{i}]')
        prev, total = f'x{i}', offset + lengths[i]
    args += ['-filter_complex', ';'.join(parts), '-map', f'[{prev}]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21',
             '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', '-t', f'{total:.3f}', out]
    subprocess.run(args, check=True)
    print(f'{out}: {total:.2f} s')


if __name__ == '__main__':
    main()
