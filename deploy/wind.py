"""Build optional public SWD Wind snapshots at the existing Pages refresh times.

Source: NOAA Global Forecast System, https://registry.opendata.aws/noaa-gfs-bdp-pds/
Only fetch selected GRIB messages. No app positions or account data are involved.
"""
import base64
import datetime as dt
import json
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen
import eccodes as ec
import numpy as np

OUT = Path('.swd-build/site/data')
ROOT = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com'
HOUR = dt.timedelta(hours=1)
FIELDS = {'pressure': ('PRMSL', 'mean sea level'), 'cape': ('CAPE', 'surface'),
          'water': ('PWAT', 'entire atmosphere (considered as a single layer)'),
          'rain': ('APCP', 'surface')}
for level in (0, 1000, 850, 700, 500, 250, 70, 10):
    FIELDS[f'w{level}'] = ('UGRD', f'{level} mb' if level else '10 m above ground')
    if level in (0, 850, 700, 500, 250):
        for code, name in [('h', 'RH'), ('t', 'TMP')]:
            FIELDS[f'{code}{level}'] = (name, f'{level} mb' if level else '2 m above ground')


def inventory(cycle, stamp):
    lead = (stamp - cycle) // HOUR
    url = f'{ROOT}/gfs.{cycle:%Y%m%d}/{cycle:%H}/atmos/gfs.t{cycle:%H}z.pgrb2.0p50.f{lead:03}'
    with urlopen(url + '.idx', timeout=10) as response:
        rows = [line.split(':') for line in response.read(350000).decode().splitlines()]
    offsets = sorted({int(r[1]) for r in rows})
    ends = {a: b - 1 for a, b in zip(offsets, offsets[1:])}
    entries = {}
    for r in rows:
        offset = int(r[1])
        if offset not in ends or r[2] != f'd={cycle:%Y%m%d%H}':
            continue
        if r[3] == 'APCP' and r[5] != f'{lead-3}-{lead} hour acc fcst':
            continue  # Never substitute a 6-hour total for 3 hours.
        entries[r[3], r[4]] = (offset, ends[offset])
    items = {}
    for key, spec in FIELDS.items():
        if spec not in entries:
            continue
        low, high = entries[spec]
        if spec[0] == 'UGRD':
            if ('VGRD', spec[1]) not in entries:
                continue
            high = entries['VGRD', spec[1]][1]
        if 0 < high-low < 5000000:
            items[key] = (url, low, high)
    if 'w0' not in items:
        raise ValueError('Missing surface wind')
    return items


def download(item):
    key, (url, low, high) = item
    try:
        req = Request(url, headers={'Range': f'bytes={low}-{high}'})
        with urlopen(req, timeout=12) as response:
            if response.status != 206:
                raise ValueError('Range unavailable')
            block = response.read(high-low+2)
        if len(block) != high-low+1 or block[:4] != b'GRIB':
            raise ValueError('Short record')
        return key, block
    except Exception as err:
        print('Wind', key, str(err)[:100])
        return key, None


def decode(key, block, stamp):
    values = []
    with tempfile.TemporaryFile() as f:
        f.write(block)
        f.seek(0)
        try:
            while (gid := ec.codes_grib_new_from_file(f)) is not None:
                try:
                    def get(k):
                        return ec.codes_get(gid, k)
                    if [get(k) for k in ['Ni','Nj','latitudeOfFirstGridPointInDegrees',
                            'longitudeOfFirstGridPointInDegrees','iDirectionIncrementInDegrees',
                            'jDirectionIncrementInDegrees','scanningMode']] != [720,361,90,0,.5,.5,0]:
                        raise ValueError('Unexpected scan')
                    if (get('validityDate'), get('validityTime')) != (int(stamp.strftime('%Y%m%d')), stamp.hour*100):
                        raise ValueError('Unexpected validity time')
                    if key.startswith('w') and key != 'water':
                        component = 'uv'[len(values)]
                        if get('shortName') != ('10' if key=='w0' else '')+component:
                            raise ValueError('Unexpected vector component')
                        if get('level') != (int(key[1:]) or 10):
                            raise ValueError('Unexpected height')
                    row = ec.codes_get_values(gid)
                    if row.size != 720*361 or not np.isfinite(row).all():
                        raise ValueError('Incomplete record')
                    if key == 'pressure':
                        row /= 100.
                    if key == 'rain' and get('units') == 'm':
                        row *= 1000.
                    row = np.rint(row * (1 if key == 'cape' else 10))
                    if row.min() <= -32768 or row.max() > 32767:
                        raise ValueError('Values outside grid encoding')
                    values.append(row.astype('<i2').tobytes())
                finally:
                    ec.codes_release(gid)
        finally:
            ec.codes_grib_multi_support_reset_file(f)
    if len(values) != (2 if FIELDS[key][0]=='UGRD' else 1):
        raise ValueError('Incomplete product')
    return base64.b64encode(b''.join(values)).decode('ascii')


def build():
    ec.codes_grib_multi_support_on()
    now = dt.datetime.now(dt.timezone.utc)
    first = now.replace(hour=now.hour//3*3, minute=0, second=0, microsecond=0)
    base = first.replace(hour=first.hour//6*6)
    frames = {}
    with ThreadPoolExecutor(6) as pool:
        for hours in (0,3,6,9,-3):
            stamp = first + HOUR*hours
            for lag in (0,6,12):
                cycle = base-HOUR*lag
                if now-cycle < 3*HOUR or stamp <= cycle:
                    continue
                try:
                    items = inventory(cycle, stamp)
                    break
                except Exception as err:
                    print('Wind index', cycle, str(err)[:120])
            else:
                continue
            valid = int(stamp.timestamp())*1000
            frames[valid] = []
            for key, block in pool.map(download, items.items()):
                if not block:
                    continue
                try:
                    payload = dict(schema=1,stamp=valid,key=key,run=cycle.isoformat(),data=decode(key,block,stamp))
                    (OUT/f'wind-{valid}-{key}.json').write_text(json.dumps(payload,separators=(',',':')))
                    frames[valid].append(key)
                except Exception as err:
                    print('Wind decode',key,str(err)[:140])
            print('SWD-WIND', stamp.isoformat(), ','.join(frames[valid]))
    (OUT/'wind.json').write_text(json.dumps(dict(schema=1,frames=frames)))
    if 'w0' not in frames.get(int(first.timestamp())*1000, []):
        print('::warning::Full wind grid delayed. Regional Open-Meteo display remains available.')


if __name__ == '__main__':
    build()
