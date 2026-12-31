"""Gladiators FC intro: puts the visible parts of the original mannequin (three.js sample model Xbot.glb) into assets/runner.glb.
   python3 build-body.py            (run from anywhere; needs numpy)
The body is welded, trimmed where the kit (jersey, shorts, socks, boots) covers it, and stored compactly in the rig's bind pose (metres).
assets/runner-data.js is the same file as text, used when index.html is opened straight from disk."""
import json,struct,base64,os,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(os.path.dirname(HERE))
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; return json.loads(b[20:20+n]),b[28+n:]
j,BIN=read(HERE+'/Xbot.glb')
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n=NC[a['type']]; d=np.dtype('<'+CT[a['componentType']]); o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or d.itemsize*n
    return np.lib.stride_tricks.as_strided(np.frombuffer(BIN,d,count=(st*(a['count']-1))//d.itemsize+n,offset=o),(a['count'],n),(st,d.itemsize)).copy()
def trs(n):
    M=np.eye(4); x,y,z,w=n.get('rotation',[0,0,0,1])
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M[:3,:3]=R*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0]); return M
world={}
def walk(i,P):
    world[i]=P@trs(j['nodes'][i])
    for c in j['nodes'][i].get('children',[]): walk(c,world[i])
for r in j['scenes'][0]['nodes']: walk(r,np.eye(4))
J=j['skins'][0]['joints']; IBM=acc(j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); JM=np.array([world[n]@IBM[k] for k,n in enumerate(J)])
names=[j['nodes'][n]['name'].replace('mixamorig','').replace(':','') for n in J]
def load(m):
    p=j['meshes'][m]['primitives'][0]; A=p['attributes']; V=acc(A['POSITION']).astype(float); N=acc(A['NORMAL']).astype(float); ji=acc(A['JOINTS_0']); w=acc(A['WEIGHTS_0']).astype(float); w/=w.sum(1,keepdims=True)
    M=np.einsum('vk,vkab->vab',w,JM[ji]); P=np.einsum('vab,vb->va',M,np.c_[V,np.ones(len(V))])[:,:3]; N=np.einsum('vab,vb->va',M[:,:3,:3],N); N/=np.linalg.norm(N,axis=1,keepdims=True)
    return P,N,ji,w,acc(p['indices']).reshape(-1,3).astype(int)
def covered(P,main):                              # hidden under the kit, with a generous overlap left at the neck, sleeves, shorts legs and sock tops
    x,y=abs(P[:,0]),P[:,1]; t=np.isin(main,['Hips','Spine','Spine1','Spine2']); sh=np.char.find(main,'Shoulder')>=0; ar=np.isin(main,['LeftArm','RightArm']); up=np.char.find(main,'UpLeg')>=0
    return (t&((y<1.395)|(x>.105)|((P[:,2]<-.02)&(y<1.50))))|(sh&((x>.105)|((P[:,2]<-.02)&(y<1.50))))|(ar&(x<.215))|(up&(y>.69))|(np.isin(main,['LeftLeg','RightLeg'])&(y<.458))|np.isin(main,['LeftFoot','RightFoot','LeftToeBase','RightToeBase'])
def body():
    out=[]
    for m,name in ((0,'joints'),(1,'limbs')):
        P,N,ji,w,F=load(m); main=np.array(names)[ji[np.arange(len(w)),w.argmax(1)]]; c=covered(P,main); F=F[~c[F].all(1)]
        out.append((name,P,N,ji,w,F))
    return out
if __name__=='__main__':
    parts=body(); S=max(abs(p[1]).max() for p in parts)
    k,kb=read(ROOT+'/assets/runner.glb'); k['nodes']=[n for n in k['nodes'] if not n.get('name','').startswith('body-')]; k.pop('meshes',None); k.pop('materials',None)
    keep=max([a['bufferView'] for a in k['accessors'] if not a.get('name','').startswith('body')])+1; k['accessors']=[a for a in k['accessors'] if not a.get('name','').startswith('body')]; k['bufferViews']=k['bufferViews'][:keep]
    end=max(v.get('byteOffset',0)+v['byteLength'] for v in k['bufferViews']); blob=bytearray(kb[:end]); meshes=[]; root=k['scenes'][0]['nodes']; root[:]=[r for r in root if r<len(k['nodes'])]
    def put(arr,ct,ty,target,stride=None,**x):
        while len(blob)%4: blob.append(0)
        v={'buffer':0,'byteOffset':len(blob),'byteLength':arr.nbytes,'target':target}
        if stride: v['byteStride']=stride
        blob.extend(arr.tobytes()); k['bufferViews'].append(v); k['accessors'].append({'name':'body','bufferView':len(k['bufferViews'])-1,'componentType':ct,'count':len(arr),'type':ty,**x}); return len(k['accessors'])-1
    for name,P,N,ji,w,F in parts:
        q=np.round(P/S*32767).astype('<i2'); n=np.round(N*127).astype('i1'); o=np.argsort(-w,1); ji=np.take_along_axis(ji,o,1).astype('u1'); w=np.take_along_axis(w,o,1); wq=np.floor(w*255+.5).astype(int); wq[:,0]+=255-wq.sum(1); wq=wq.astype('u1'); ji[wq==0]=0
        key=np.c_[q,n//6,ji,wq//4].astype(int); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); F=inv[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
        used,F2=np.unique(F,return_inverse=True); F=F2.reshape(-1,3); s=first[used]; pad=lambda a,t:np.c_[a,np.zeros(len(a),t)].astype(t)
        p4=pad(q[s],'<i2'); A={'POSITION':put(p4,5122,'VEC3',34962,8,normalized=True,min=(q[s].min(0)/32767).tolist(),max=(q[s].max(0)/32767).tolist()),'NORMAL':put(pad(n[s],'i1'),5120,'VEC3',34962,4,normalized=True),'JOINTS_0':put(ji[s],5121,'VEC4',34962),'WEIGHTS_0':put(wq[s],5121,'VEC4',34962,normalized=True)}
        assert len(s)<65536; meshes.append({'name':'body-'+name,'extras':{'joints':names,'scale':S},'primitives':[{'attributes':A,'indices':put(F.astype('<u2').reshape(-1,1),5123,'SCALAR',34963)}]})
        k['nodes'].append({'name':'body-'+name,'mesh':len(meshes)-1}); root.append(len(k['nodes'])-1); print(name,len(s),'vertices',len(F),'triangles')
    k['meshes']=meshes; k['extensionsUsed']=sorted(set(k.get('extensionsUsed',[]))|{'KHR_mesh_quantization'}); k['extensionsRequired']=sorted(set(k.get('extensionsRequired',[]))|{'KHR_mesh_quantization'})
    while len(blob)%4: blob.append(0)
    k['buffers']=[{'byteLength':len(blob)}]; js=json.dumps(k,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
    g=b'glTF'+struct.pack('<II',2,28+len(js)+len(blob))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(blob))+b'BIN\0'+bytes(blob)
    head=open(ROOT+'/assets/runner-data.js').read(200); pre=head[:head.index('"')+1] if '"' in head else head[:head.index("'")+1]
    open(ROOT+'/assets/runner.glb','wb').write(g); open(ROOT+'/assets/runner-data.js','w').write(pre+base64.b64encode(g).decode()+pre[-1]+';\n'); print('runner.glb',len(g)//1024,'KB, starts',pre)
