"""Turn the existing compiled shell and current web source into an unsigned build."""
import sys,struct,zipfile
from pathlib import Path
home=Path(__file__).resolve().parents[1];app=home/'app'
assert len(sys.argv)==3 and sys.argv[1] in ('trial','release'), 'pack.py trial|release file.apk'
trial=sys.argv[1]=='trial'
def manifest():
    raw=(app/'AndroidManifest.xml').read_bytes()
    def u(fmt,p):return struct.unpack_from('<'+fmt,raw,p)
    # Preserve typed resource IDs, namespace references and all attributes from TMD 2.7.
    assert u('HH',0)==(3,8)
    p=8
    ident,hdr,size,n,styles,flags,start,st=u('HHIIIIII',p)
    assert ident==1 and not (styles or st or flags) and start==hdr+4*n
    strings=[]
    for i in range(n):
        loc=p+start+u('I',p+hdr+4*i)[0];ln=u('H',loc)[0]
        strings.append(raw[loc+2:loc+2+2*ln].decode('utf-16le'))
    assert 'pk.tmd.weather' in strings and '2.7' in strings
    changes={'2.7':'2.8'}
    if trial:
        changes.update({'pk.tmd.weather':'pk.tmd.monsoonlab','TMD':'TMD 2.8 Lab','TMD Weather':'TMD Lab Weather',
            'TMD Storm Tracker':'TMD Lab Storm Tracker'})
        for k in ['.Main','.WeatherJob','.StormWidget','.WeatherWidget','.Lightning']:
            assert k in strings
            changes[k]='pk.tmd.weather'+k
    table=bytearray(raw[p:p+start]); pool=bytearray()
    for i,s in enumerate(strings):
        tt=changes.get(s,s).encode('utf-16le')
        struct.pack_into('<I',table,hdr+4*i,len(pool))
        pool+=struct.pack('<H',len(tt)//2)+tt+b'\0\0'
    pool+=b'\0'*(-len(pool)%4)
    struct.pack_into('<I',table,4,len(table)+len(pool))
    out=bytearray(raw[:8])+table+pool
    p+=size;found=0
    while p<len(raw):
        kind,h,size=u('HHI',p)
        c=bytearray(raw[p:p+size])
        if kind==0x102 and strings[u('I',p+20)[0]]=='manifest':
            for index in range(u('H',p+28)[0]):
                a=36+20*index
                if strings[u('I',p+a+4)[0]]=='versionCode':
                    assert u('I',p+a+16)[0]==9
                    struct.pack_into('<I',c,a+16,10)
                    found+=1
        out+=c;p+=size
    assert found==1
    struct.pack_into('<I',out,4,len(out))
    return out
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED,compresslevel=9) as f:
    for path in sorted(app.rglob('*')):
        if not path.is_file():continue
        name=path.relative_to(app).as_posix()
        data=manifest() if name=='AndroidManifest.xml' else path.read_bytes()
        f.writestr(name,data,compress_type=0 if name=='resources.arsc' else 8)
