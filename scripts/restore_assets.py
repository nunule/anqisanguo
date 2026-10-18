"""Rebuild browser assets directly from the supplied 1997 Windows game archive.

Usage: python3 scripts/restore_assets.py /path/to/original.zip
Requires Pillow. No original executable is run.
"""
from pathlib import Path
from io import BytesIO
import hashlib
import json
import struct
import shutil
import subprocess
import sys
import tempfile
import zipfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public' / 'assets' / 'original'
STAGES = ['虎牢關之戰', '長板橋之戰', '五丈原之戰', '火燒連環船', '洛陽之戰']
HEROES = ['劉備', '諸葛亮', '關羽', '張飛', '趙雲', '黃忠', '曹操', '司馬懿',
          '夏侯惇', '典韋', '許褚', '張遼', '孫權', '周瑜', '陸遜', '甘寧', '黃蓋', '太史慈']
KINDS = ['主公', '軍師', '武將', '長槍兵', '刀盾兵', '騎兵', '火炮', '戰車', '呂布']
SOURCE_SHA256 = 'f0b644c0d51e8098496c1b0a6b0390bed3c7e9f0c075817625d07f433ff95656'


def u16(b, o=0):
    return struct.unpack_from('<H', b, o)[0]


def u32(b, o=0):
    return struct.unpack_from('<I', b, o)[0]


def pak_entries(data):
    assert data[:7] == b'COOL100'
    result = {}
    for i in range(u16(data, 7)):
        o = 9 + i * 21
        name = data[o:o + 13].decode('ascii').strip().strip('\0').lower()
        size, offset = struct.unpack_from('<II', data, o + 13)
        result[name] = data[offset:offset + size]
    return result


def chunks(data):
    o = 0
    while o + 8 <= len(data):
        size = u32(data, o + 4)
        yield data[o:o + 4].decode('ascii'), data[o + 8:o + 8 + size]
        o += 8 + size


def decode_sprites(data, palette):
    frames = []
    for i in range(u32(data) // 4):
        o = u32(data, i * 4)
        size, width, height = struct.unpack_from('<3H', data, o)
        stream = data[o + 6:o + 6 + size]
        pixels = bytearray()
        j = 0
        while j < len(stream):
            count = stream[j]
            j += 1
            if count & 128:
                pixels.extend(bytes(count & 127))
            else:
                pixels.extend(stream[j:j + count])
                j += count
        assert len(pixels) == width * height, (i, width, height, len(pixels))
        image = Image.frombytes('P', (width, height), bytes(pixels))
        image.putpalette(palette)
        image.info['transparency'] = 0
        frames.append(image.convert('RGBA'))
    return frames


def animation_groups(data, frame_count):
    # The SPE header points to 16-byte animation instructions, terminated by u16(0).
    base = data[2]
    first = u16(data, base)
    groups = []
    for i in range(first // 2):
        o = base + u16(data, base + i * 2)
        sequence = []
        while o + 16 <= len(data) and u16(data, o):
            frame = data[o + 7]
            if frame < frame_count:
                sequence.append({'frame': frame, 'mirror': bool(data[o + 6] & 64),
                                 'flipY': bool(data[o + 6] & 128),
                                 'duration': max(1, data[o + 6] & 63) * 70,
                                 'x': struct.unpack_from('<h', data, o + 2)[0],
                                 'y': struct.unpack_from('<h', data, o + 4)[0],
                                 'motionPeriod': max(1, data[o + 8] & 63),
                                 'dx': struct.unpack_from('b', data, o + 9)[0],
                                 'dy': struct.unpack_from('b', data, o + 10)[0],
                                 'dz': struct.unpack_from('b', data, o + 11)[0],
                                 'hit': bool(data[o + 12]),
                                 'hurtSound': u16(data, o + 14) == 1})
            o += 16
        groups.append(sequence)
    return groups


def main(archive):
    DEST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        files = {Path(n).name.lower(): z.read(n) for n in z.namelist()
                 if not n.startswith('__MACOSX/') and not n.endswith('/')}
    source = files['chess3.exe']
    # PE .data virtual address 0x417000 maps to file offset 0x14a00 in this build.
    def exe_at(address):
        return address - 0x417000 + 0x14a00
    assert hashlib.sha256(source).hexdigest() == SOURCE_SHA256, 'Unsupported executable build'
    meta = {'source': {'executableSha256': hashlib.sha256(source).hexdigest(),
                       'archive': Path(archive).name}, 'maps': [], 'characters': [], 'movement': []}
    palette = None
    for stage in range(1, 6):
        map_chunks = list(chunks(files[f'map{stage}.wad']))
        data = dict(map_chunks)
        head = data['WDHD']
        width, height = struct.unpack_from('<HH', head)
        # WAD CMAP uses 6-bit VGA channels; PNG needs 8-bit channels.
        colors = [min(255, v * 4) for v in data['CMAP']]
        if palette is None:
            palette = colors
        image = Image.frombytes('P', (width, height), data['BODY'])
        image.putpalette(colors)
        image.save(DEST / f'map{stage}.png')
        meta['maps'].append({'id': stage, 'name': STAGES[stage - 1], 'width': width,
                             'height': height, 'cols': head[4], 'rows': head[5],
                             'originX': u16(head, 6), 'originY': u16(head, 8),
                             'cells': list(head[10:266])})
        scenery = decode_sprites(data['SSPR'], colors)
        cell_w, cell_h = max(f.width for f in scenery), max(f.height for f in scenery)
        atlas = Image.new('RGBA', (cell_w * 8, cell_h * ((len(scenery) + 7) // 8)))
        rects = []
        for i, frame in enumerate(scenery):
            x, y = i % 8 * cell_w, i // 8 * cell_h
            atlas.paste(frame, (x, y))
            rects.append({'x': x, 'y': y, 'w': frame.width, 'h': frame.height})
        atlas.save(DEST / f'scenery-{stage}.png')
        meta['maps'][-1]['scenery'] = {'frames': rects,
            'groups': animation_groups(data['SSPE'], len(scenery)),
            'instances': [dict(zip(['group', 'x', 'y', 'layer'], struct.unpack('<HhhB', value)))
                          for tag, value in map_chunks if tag == 'SDOT']}
    # Original interface PCXs retain their own palettes, with black transparent in overlays.
    for archive_name in ['other.pak', 'jman.pak']:
        for name, data in pak_entries(files[archive_name]).items():
            if name.endswith('.pcx'):
                image = Image.open(BytesIO(data))
                image.load()
                # Keep both sizes of stage labels and load backgrounds.
                prefix = 'ui-' if archive_name == 'jman.pak' else ''
                if name == 'jman.pcx':
                    image.info['transparency'] = 0
                image.save(DEST / (prefix + Path(name).stem + '.png'))
    man = pak_entries(files['man.pak'])
    other = pak_entries(files['other.pak'])
    # The executable loads sprites in PAK directory order, not filename order.
    sprite_codes = [Path(name).stem for name in man if name.endswith('.spr')]
    for char_id in range(34):
        code = f'{char_id:02}'
        frames = decode_sprites(man[sprite_codes[char_id] + '.spr'], palette)
        max_w, max_h = max(f.width for f in frames), max(f.height for f in frames)
        atlas = Image.new('RGBA', (max_w * 8, max_h * ((len(frames) + 7) // 8)))
        rects = []
        shared_code = f'{19 if 18 <= char_id <= 20 else (21 + (char_id - 21) // 3 * 3 if 21 <= char_id <= 32 else char_id):02}'
        spa = man[shared_code + '.spa']
        for i, image in enumerate(frames):
            x, y = i % 8 * max_w, i // 8 * max_h
            atlas.paste(image, (x, y))
            flags, pivot_x, pivot_y, shadow = struct.unpack_from('<BbbB', spa, i * 4)
            rects.append({'x': x, 'y': y, 'w': image.width, 'h': image.height,
                          'pivotX': pivot_x, 'pivotY': pivot_y, 'shadow': shadow})
        atlas.save(DEST / f'char-{code}.png')
        o = exe_at(0x41789f) + char_id * 24
        entry = source[o:o + 24]
        faction, kind = entry[6], entry[7]
        name = HEROES[char_id] if char_id < 18 else (KINDS[kind - 1])
        sound = entry[21] - 4
        meta['characters'].append({'id': char_id, 'name': name, 'faction': faction,
            'kind': kind, 'counts': list(entry[1:6]), 'frames': rects,
            'groups': animation_groups(man[shared_code + '.spe'], len(frames)),
            'sound': sound if 0 <= sound < 24 else None})
    flags = decode_sprites(other['pic.spr'], palette)
    for i, image in enumerate(flags):
        image.save(DEST / f'flag-{i:02}.png')
    counts = source[exe_at(0x417bf8):exe_at(0x417bf8) + 9]
    for kind, count in enumerate(counts):
        start = exe_at(0x417c08) + kind * 128
        meta['movement'].append([list(struct.unpack_from('<bb', source, start + i * 2))
                                 for i in range(count)])
    # Retain exactly the audio files supplied with the archive.
    audio = DEST / 'audio'
    audio.mkdir(exist_ok=True)
    for name, data in files.items():
        if name.endswith('.wav'):
            (audio / name).write_bytes(data)
    if shutil.which('ffmpeg'):
        with tempfile.TemporaryDirectory() as directory:
            video = Path(directory) / 'chess3.avi'
            video.write_bytes(files['chess3.avi'])
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(video),
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                            str(DEST / 'intro.mp4')], check=True)
    (DEST / 'game-data.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
    print(json.dumps({'characters': len(meta['characters']),
                      'stages': [{'name': m['name'], 'size': [m['rows'], m['cols']],
                                  'pieces': sum(c['counts'][i] for c in meta['characters'])}
                                 for i, m in enumerate(meta['maps'])]}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main(sys.argv[1])
