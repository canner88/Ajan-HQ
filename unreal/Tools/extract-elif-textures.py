import sys,struct,json,io
from pathlib import Path
from PIL import Image
src=Path(sys.argv[1]);dest=Path(sys.argv[2])
if dest.exists():raise RuntimeError("Temporary texture folder exists")
b=src.read_bytes();assert b[:4]==b"glTF"
n,kind=struct.unpack_from("<II",b,12);assert kind==0x4e4f534a
j=json.loads(b[20:20+n].decode("utf8").strip())
pos=20+n;bn,bk=struct.unpack_from("<II",b,pos);assert bk==0x004e4942
payload=b[pos+8:pos+8+bn];dest.mkdir()
mapping={}
for i,img in enumerate(j["images"]):
    v=j["bufferViews"][img["bufferView"]]; assert v.get("buffer",0)==0
    raw=payload[v.get("byteOffset",0):v.get("byteOffset",0)+v["byteLength"]]
    name=img["name"];assert name.replace("_","").isalnum()
    with Image.open(io.BytesIO(raw)) as im:
        mode="RGBA" if "opacity" in name else "RGB"
        im.convert(mode).save(dest/(name+".png"))
        mapping[name]={"size":list(im.size),"mode":mode}
print("AHQ_TEXTURE_DECODE",json.dumps(mapping))
