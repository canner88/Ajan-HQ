"""Original metric HQ asset generator. No external art, images, downloads or dependencies."""
import bpy, math, json, sys, hashlib
from pathlib import Path
from mathutils import Vector, Matrix
import numpy as np

ROOT=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert ROOT.name=='OfficeFurniture-v1'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'; scene.unit_settings.scale_length=1
parts=[]; registry=[]; materials={}
def material(name,col,rough=.5,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    materials[name]=m;return m
oak=material('M_HQ_NaturalOak',(.42,.205,.076),.42)
edge=material('M_HQ_OakEdge',(.30,.13,.045),.47)
black=material('M_HQ_PowderCoat',(.031,.036,.041),.49,.35)
fabric=material('M_HQ_CharcoalFabric',(.07,.079,.087),.88)
meshmat=material('M_HQ_BreathableMesh',(.048,.056,.062),.89)
trim=material('M_HQ_Nylon',(.021,.025,.031),.58)
metal=material('M_HQ_BrushedAlloy',(.44,.49,.52),.3,.8)
rubber=material('M_HQ_Rubber',(.019,.021,.023),.92)
screen=material('M_HQ_MatteScreen',(.025,.045,.061),.27)
screenbezel=material('M_HQ_MonitorHousing',(.023,.028,.035),.43)
paper=material('M_HQ_DisplayMark',(.19,.28,.34),.55)
# Original deterministic oak veneer; all pixels are generated (not sourced).
# Long, gently curved grain with pores and subtle warm variation.
S=512
x,y=np.meshgrid(np.linspace(0,1,S,dtype=np.float32),np.linspace(0,1,S,dtype=np.float32))
bend=.006*np.sin(y*12)+.002*np.sin(y*35+x*14)
g=x+bend+.002*np.sin(y*60+x*31)
grain=np.sin(2*np.pi*g*43+.45*np.sin(y*19))
fine=np.sin(2*np.pi*g*103+.15*np.sin(y*65))
pores=np.maximum(0,np.sin(2*np.pi*g*61))**14*(.4+.6*np.sin(y*97+x*19)**2)
rng=np.random.default_rng(3212)
shade=.055*grain+.022*fine-.07*pores+.016*np.sin(y*6+x*11)+.012*rng.normal(size=(S,S))
base=np.stack([.62+shade,.405+shade*.83,.211+shade*.58,np.ones_like(shade)],axis=-1).clip(0,1).astype('float32')
wood=bpy.data.images.new('HQ_Oak_Original',width=S,height=S,alpha=False)
wood.pixels.foreach_set(base.reshape(-1));wood.filepath_raw=str(ROOT/'HQ_Oak_Original.png');wood.file_format='PNG';wood.save()
wood.colorspace_settings.name='sRGB'
tex=oak.node_tree.nodes.new('ShaderNodeTexImage');tex.image=wood
oak.node_tree.links.new(tex.outputs['Color'],oak.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
wood.pack()

def activate(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o

def finish(o,m,name,smooth=False):
    o.name=name;o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    parts.append(o);return o

def cub(name,loc,dims,m,bev=.005,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.dimensions=dims;o.rotation_euler=rot
    activate(o);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev>0:
        mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bev;mod.segments=3;mod.limit_method='ANGLE'
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL');mod.keep_sharp=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(o,m,name)

def cyl(name,loc,r,depth,m,rot=(0,0,0),verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc,rotation=rot)
    o=bpy.context.object
    for p in o.data.polygons:
        if len(p.vertices)==4:p.use_smooth=True
    return finish(o,m,name)

def sphere(name,loc,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=loc)
    o=bpy.context.object;o.scale=scale
    activate(o);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,m,name,True)

def tube(name,points,r,m,sections=8,closed=False):
    ps=[Vector(p) for p in points];vs=[];faces=[]
    for i,p in enumerate(ps):
        prev=ps[(i-1)%len(ps)] if closed or i else ps[0]
        nex=ps[(i+1)%len(ps)] if closed or i<len(ps)-1 else ps[-1]
        t=(nex-prev).normalized()
        ref=Vector((0,0,1)) if abs(t.z)<.94 else Vector((1,0,0))
        u=t.cross(ref).normalized();v=t.cross(u).normalized()
        for j in range(sections):
            a=2*math.pi*j/sections;vs.append(p+r*(u*math.cos(a)+v*math.sin(a)))
    last=len(ps) if closed else len(ps)-1
    for i in range(last):
        n=(i+1)%len(ps)
        for j in range(sections):
            k=(j+1)%sections;faces.append((i*sections+j,i*sections+k,n*sections+k,n*sections+j))
    if not closed:
        faces.append(tuple(reversed(range(sections))))
        faces.append(tuple(range((len(ps)-1)*sections,len(ps)*sections)))
    md=bpy.data.meshes.new(name);md.from_pydata(vs,[],faces);md.update()
    o=bpy.data.objects.new(name,md);bpy.context.collection.objects.link(o)
    return finish(o,m,name,True)

def seg(name,a,b,r,m):
    a,b=Vector(a),Vector(b);d=b-a
    q=Vector((0,0,1)).rotation_difference(d.normalized())
    return cyl(name,(a+b)/2,r,d.length,m,q.to_euler(),16)

def lohi(o):
    bpy.context.view_layer.update()
    v=[o.matrix_world@p.co for p in o.data.vertices]
    return [[min(p[i] for p in v) for i in range(3)],[max(p[i] for p in v) for i in range(3)]]

def stats(o):
    o.data.calc_loop_triangles()
    return {'bounds_m':lohi(o),'triangles':len(o.data.loop_triangles),'materials':[m.name for m in o.data.materials]}

def wooduv(o):
    if oak.name not in [m.name for m in o.data.materials]:return
    mesh=o.data;uv=mesh.uv_layers.active or mesh.uv_layers.new(name='VeneerUV')
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index]!=oak:continue
        # Dimensions are metric; retain coherent grain over the tabletop.
        n=poly.normal;axis=max(range(3),key=lambda i:abs(n[i]))
        for li in poly.loop_indices:
            p=mesh.vertices[mesh.loops[li].vertex_index].co
            if axis==2: coords=(p.x/.90+.5,p.y/1.6+.5)
            elif axis==0:coords=(p.z/.80+.5,p.y/1.6+.5)
            else:coords=(p.z/.80+.5,p.x/.90+.5)
            uv.data[li].uv=coords

def save_asset(name,description):
    global parts
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join();o=bpy.context.object;o.name=name;o.data.name=name
    bpy.context.scene.cursor.location=(0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR',center='MEDIAN')
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    wooduv(o)
    logical=stats(o)
    # Authored +X forward -> Blender -Y forward for the same verified
    # FBX/ForceFrontXAxis convention as Ajan HQ's rig importer.
    o.data.transform(Matrix.Rotation(-math.pi/2,4,'Z'));o.data.update()
    export=stats(o);activate(o)
    target=ROOT/(name+'.fbx')
    bpy.ops.export_scene.fbx(filepath=str(target),use_selection=True,object_types={'MESH'},
        axis_forward='-Y',axis_up='Z',apply_unit_scale=True,global_scale=1,
        add_leaf_bones=False,bake_anim=False,path_mode='RELATIVE',embed_textures=False)
    registry.append(dict(name=name,description=description,logical=logical,export=export,
                         file=target.name,bytes=target.stat().st_size,
                         sha256=hashlib.sha256(target.read_bytes()).hexdigest()))
    parts=[];o.hide_set(True);return o

# CHAIR — origin at seat surface, floor -0.48 m. Keep pilot wrist region free.
cub('SeatShell',(0,0,-.052),(.475,.48,.024),trim,.011)
cub('SeatCushion',(0,0,-.030),(.49,.49,.060),fabric,.023)
# front waterfall edge still inside original 49cm footprint.
tube('SeatSeam',[(.21,-.18,-.023),(.227,-.115,-.023),(.232,0,-.023),(.227,.115,-.023),(.21,.18,-.023)],.0018,meshmat)
# Spline-like contour across lumbar, shoulders, taper; all front surface x <= -.225.
def back(h,s):
    width=.241+.022*math.sin(math.pi*h)-.028*h*h
    z=.018+.585*h
    x=-.278+.025*math.exp(-((h-.28)/.23)**2)+.020*s*s-.017*h
    return (min(x,-.238),width*s,z)
outline=[]
for j in range(13):outline.append(back(j/12,-1))
for i in range(1,13):outline.append(back(1,-1+i/6))
for j in range(11,-1,-1):outline.append(back(j/12,1))
for i in range(11,0,-1):outline.append(back(0,-1+i/6))
tube('CurvedBackFrame',outline,.014,black,10,True)
# Woven lattice is genuine modeled geometry, no opaque rectangle/card.
for j in range(1,27):
    s=-1+j*2/27
    tube('MeshWarp',[back(k/19,s) for k in range(20)],.00175,meshmat,5)
for k in range(1,36):
    h=k/36
    tube('MeshWeft',[(p[0]-.0016,p[1],p[2]) for p in [back(h,-1+j/16*2) for j in range(17)]],.00165,meshmat,5)
tube('LumbarSupport',[(-.289,-.19,.17),(-.269,-.10,.19),(-.264,0,.205),(-.269,.10,.19),(-.289,.19,.17)],.014,trim,10)
seg('BackStem',(-.27,0,-.055),(-.31,0,.20),.031,black)
cub('Mechanism',(0,0,-.083),(.31,.26,.043),black,.012)
# pneumatic lift, pedestal and caster pair housings
cyl('LiftOuter',(0,0,-.285),.037,.25,black)
cyl('LiftPiston',(0,0,-.138),.020,.115,metal)
cyl('Hub',(0,0,-.403),.053,.055,black)
for i in range(5):
    a=i*math.tau/5;u=Vector((math.cos(a),math.sin(a),0));v=Vector((-u.y,u.x,0))
    seg('Spoke',u*.025+Vector((0,0,-.406)),u*.248+Vector((0,0,-.424)),.021,black)
    center=u*.267+Vector((0,0,-.433))
    cyl('CasterSwivel',center+Vector((0,0,.018)),.022,.033,trim)
    # rolling twin casters on horizontal axle; lowest point z=-.48.
    q=Vector((0,0,1)).rotation_difference(v).to_euler()
    for side in [-1,1]:cyl('CasterWheel',center+v*side*.018,.047,.017,rubber,q,24)
    cyl('CasterAxle',center,.015,.060,metal,q,16)
save_asset('SM_HQ_ErgoChair','Seat-plane pivot, +X logical front, curved mesh-back and twin casters; no arms on active seats')

# Optional armrest attachment, same seat pivot. Use only visitor/chairs whose
# measured arm/torso clearances pass; entirely independent from active pilot.
for side in [-1,1]:
    y=side*.267
    tube('ArmStem',[(-.09,y,-.055),(-.12,y,.085),(-.095,y,.16),(-.035,y,.185)],.018,black,10)
    cub('MoldedArmPad',(.015,y,.196),(.24,.072,.033),trim,.014)
save_asset('SM_HQ_ChairArms','Optional armrest pair; exact same seat-plane pivot; never add to active calibrated chairs without contact test')

# DESK — working plane pivot; 86x150cm worktop, 76cm floor.
cub('OakWorktop',(0,0,-.023),(.86,1.50,.046),oak,.0055)
cub('VeneerUnderEdge',(0,0,-.049),(.845,1.487,.008),edge,.003)
for x in [-.33,.33]:
    for y in [-.66,.66]:
        cub('PowderCoatedLeg',(x,y,-.403),(.051,.051,.714),black,.0035)
        cub('LevelingFoot',(x,y,-.753),(.057,.057,.014),trim,.003)
for y in [-.66,.66]:cub('SideRail',(0,y,-.085),(.70,.048,.064),black,.003)
cub('CableTray',(.28,0,-.116),(.17,1.20,.028),black,.006)
for y in [-.40,0,.40]:cub('CableTrayTab',(.28,y,-.087),(.04,.08,.06),black,.003)
save_asset('SM_HQ_Desk','Worktop plane pivot, nominal 86 x 150 cm, floor -76 cm, actual original oak texture and steel legs')

# Mobile pedestal/cabinet, floor pivot. Depth reduced to avoid support overlap;
# placement/legacy collision unchanged unless scene owner explicitly revises it.
cub('CabinetCarcass',(0,0,.285),(.60,.33,.54),edge,.005)
cub('CabinetTop',(0,0,.561),(.61,.335,.022),oak,.005)
for x in [-.24,.24]:
    for y in [-.115,.115]:cyl('PedestalFoot',(x,y,.011),.019,.022,trim)
for i,(z,height) in enumerate([(.125,.205),(.343,.19),(.492,.101)]):
    cub('DrawerFace',(-.306,0,z),(.023,.312,height),oak,.0035)
    # rail handles have real open space.
    for y in [-.047,.047]:seg('HandleStandoff',(-.318,y,z+.018),(-.335,y,z+.018),.006,metal)
    seg('HandleRail',(-.335,-.055,z+.018),(-.335,.055,z+.018),.008,metal)
cyl('DrawerLock',(-.321,.102,.51),.009,.006,metal,(0,math.pi/2,0))
save_asset('SM_HQ_Cabinet','Drawer pedestal base pivot, 33.5 cm width, roughly 65 cm depth including handles')

# MONITOR — base pivot on desk, screen looks toward user (-X).
cub('DisplayFoot',(0,0,.012),(.225,.25,.024),screenbezel,.010)
cub('StandColumn',(.049,0,.102),(.045,.055,.182),black,.009)
cub('VesaMount',(.040,0,.28),(.044,.105,.107),trim,.008)
cub('DisplayShell',(0,0,.281),(.056,.59,.35),screenbezel,.013)
cub('MatteGlass',(-.0299,0,.291),(.007,.557,.310),screen,.002)
# Tiny physical control/notification, not a fake colored rectangle desktop.
cub('PowerLED',(-.030,.246,.123),(.003,.009,.002),paper,.001)
for i in range(10):cub('BackVent',(.028,-.126+i*.028,.366),(.002,.015,.004),trim,.0006)
cub('CableGuide',(.071,0,.127),(.020,.022,.061),trim,.003)
tube('PowerCable',[(.029,-.022,.155),(.068,-.022,.08),(.069,-.10,.028),(.05,-.155,.007)],.0031,rubber)
save_asset('SM_HQ_Monitor','Desk-plane pivot at stand base; 59cm monitor with matte display, bevel housing, articulated stand and discrete cable')

# Save compact, editable source collection. All canonical pivots are 0; separate
# objects hidden in viewport to avoid overlapping when opening the source blend.
for o in bpy.context.scene.objects:
    if o.type=='MESH' and o.name=='SM_HQ_ErgoChair':o.hide_set(False)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'OfficeFurniture-v1.blend'),compress=True)

# Independent FBX re-import validates persisted geometry, slots, dimensions and
# scale. No Unreal import, visual render, material acceptance or collision claim.
for row in registry:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(ROOT/row['file']))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert len(meshes)==1, f"{row['name']} expected one mesh, got {len(meshes)}"
    reopened=stats(meshes[0]);row['roundtrip']=reopened
    a=row['export']['bounds_m'];b=reopened['bounds_m']
    row['max_bound_delta_m']=max(abs(a[i][j]-b[i][j]) for i in range(2) for j in range(3))
    # Cached slot names can suffix .001 depending on importer; validate names.
    row['passed']=row['max_bound_delta_m']<.001 and reopened['triangles']==row['export']['triangles'] and set(reopened['materials'])==set(row['export']['materials'])
    print('HQ_FURNITURE_ROUNDTRIP',row['name'],row['passed'],reopened['triangles'],row['max_bound_delta_m'])
    assert row['passed'], f"FBX roundtrip failure: {row['name']}: {row}"
total=sum(p.stat().st_size for p in ROOT.iterdir() if p.is_file())
report={'schema':'hq.original-furniture.v1','blender':bpy.app.version_string,'source':'Original Blender geometry and deterministic generated oak pixels; no copied/downloaded models or images','total_source_bytes':total,'files':registry,'passed':all(r['passed'] for r in registry) and total<30_000_000,'claim':'Blender FBX re-import geometry/slot validation only; Unreal import and rendering pending.'}
(ROOT/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
assert report['passed'], 'Source budget exceeded'
print('HQ_FURNITURE_FINAL',json.dumps({'passed':report['passed'],'bytes':total,'assets':len(registry)}))
