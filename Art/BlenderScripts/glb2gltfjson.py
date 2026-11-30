# GLB -> .gltf.json with the binary buffer embedded as a data URI (the format the game loads).
import base64, json, struct, sys
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
assert b[:4] == b'glTF'
off, doc, binary = 12, None, b''
while off < len(b):
    n, kind = struct.unpack('<I4s', b[off:off + 8])
    chunk = b[off + 8:off + 8 + n]
    if kind == b'JSON':
        doc = json.loads(chunk)
    elif kind == b'BIN\x00':
        binary = chunk
    off += 8 + n
doc['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binary).decode()
json.dump(doc, open(dst, 'w'), separators=(',', ':'))
print(dst, len(json.dumps(doc)) // 1024, 'KB')
