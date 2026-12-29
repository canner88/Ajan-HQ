import bpy,json,sys,math
from pathlib import Path
from mathutils import Matrix,Vector
src=Path(sys.argv[sys.argv.index('--')+1]);out=src.parent
sample=json.loads(src.read_text(encoding='utf-8')); fps=sample['fps']; seconds=sample['seconds']; steps=fps*seconds
model_id=sample['target']; assert model_id in ('sophia_formal','aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart') and out.name==model_id and sample['authoredFrames']==0
native=Path(__file__).resolve().parent.parent
file=out/(model_id+'_OriginalSeatedIdle.fbx')
assert not file.exists(),'Do not overwrite validated source'
family=native/'SourceAssets'/('CharacterDiversity' if model_id in ('sophia_formal','aisha_formal','daniel_formal','kenji_formal') else 'CharacterDiversityWave2')
baseline=native/'SourceAssets'/'CharacterPilotClean'/'Elif-baseline.blend' if model_id=='sophia_formal' else family/model_id/'character.blend'
if baseline.exists():bpy.ops.wm.open_mainfile(filepath=str(baseline))
else:
 import hashlib
 inventory=json.loads((family/'inventory.json').read_text(encoding='utf8'))
 spec=next(r for r in inventory['models'] if r['id']==model_id)
 fbx=family/model_id/'character.fbx'
 assert spec['roundtrip_pass'] and hashlib.sha256(fbx.read_bytes()).hexdigest()==spec['fbx_sha256'], 'Baseline FBX not verified'
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.fbx(filepath=str(fbx),use_anim=False)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
assert len(arm.data.bones)==80
# Three/glTF basis -> Blender glTF import basis (x,y,z) -> (x,-z,y)
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def convert(a): return C @ Matrix([a[i:i+4] for i in range(0,16,4)]).transposed() @ C.inverted()
names=[b.name for b in arm.data.bones];missing=set(names)-set(sample['rest'])
assert not missing, f'Bone names unmatched: {missing}'
world=arm.matrix_world.copy(); inv=world.inverted()
rest={b.name:world @ b.matrix_local for b in arm.data.bones}
src_rest={n:convert(sample['rest'][n]) for n in names}
rest_errors={n:(rest[n].translation-src_rest[n].translation).length for n in names}
print('REST_MAX',max(rest_errors.values()),'ARM_WORLD',list(world))
assert max(rest_errors.values())<.001, f'Rest position mismatch {max(rest_errors.values())}'
scene=bpy.context.scene;scene.render.fps=fps;scene.render.fps_base=1;scene.frame_start=1;scene.frame_end=steps+1
arm.animation_data_clear()
pose=arm.pose.bones
# parent-first iteration; convert the rest-relative world delta rather than copy
# quaternion channels across differing Blender/glTF bone local axis conventions.
def depth(b):
 d=0
 while b.parent:d+=1;b=b.parent
 return d
ordered=sorted(pose,key=depth)
prev_quat={}
max_pose_error=0;expected_frames=[]
for row in sample['frames']:
 frame=row['frame'];scene.frame_set(frame)
 target={n:convert(row['matrices'][n]) @ src_rest[n].inverted() @ rest[n] for n in names}
 expected_frames.append({n:list(target[n].translation) for n in names})
 # calculate matrix_basis with parent desired pose, avoiding dependency graph update 80 times/frame
 for b in ordered:
  local=inv @ target[b.name]
  parent= b.parent
  if parent:
   basis=b.bone.convert_local_to_pose(local,b.bone.matrix_local,parent_matrix=inv @ target[parent.name],parent_matrix_local=parent.bone.matrix_local,invert=True)
  else:basis=b.bone.convert_local_to_pose(local,b.bone.matrix_local,invert=True)
  loc,rot,scale=basis.decompose()
  if b.name in prev_quat and prev_quat[b.name].dot(rot)<0:rot.negate()
  prev_quat[b.name]=rot.copy()
  b.rotation_mode='QUATERNION';b.location=loc;b.rotation_quaternion=rot;b.scale=scale
  b.keyframe_insert('location',frame=frame,group=b.name);b.keyframe_insert('rotation_quaternion',frame=frame,group=b.name);b.keyframe_insert('scale',frame=frame,group=b.name)
 bpy.context.view_layer.update()
 max_pose_error=max(max_pose_error,max(((world @ pose[n].matrix).translation-target[n].translation).length for n in names))
assert max_pose_error<.001, f'Pose conversion error {max_pose_error}'
action=arm.animation_data.action;action.name=model_id+'_OriginalSeatedIdle'
# FBX export bake at every sample, no reduction, only this action. Include original
# skeletal mesh for skeleton-compatible Unreal animation import; no texture copies.
bpy.ops.export_scene.fbx(filepath=str(file),use_selection=False,object_types={'ARMATURE','MESH'},axis_forward='-Y',axis_up='Z',add_leaf_bones=False,bake_anim=True,bake_anim_use_all_bones=True,bake_anim_use_nla_strips=False,bake_anim_use_all_actions=False,bake_anim_force_startend_keying=True,bake_anim_step=1,bake_anim_simplify_factor=0,path_mode='STRIP',embed_textures=False)
# Reopen exported file without baseline and verify animation and world joint coordinates.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=fps
bpy.ops.import_scene.fbx(filepath=str(file),use_anim=True,anim_offset=1.0)
scene=bpy.context.scene;arm=next(o for o in scene.objects if o.type=='ARMATURE');action=arm.animation_data.action
assert len(arm.data.bones)==80 and set(arm.data.bones.keys())==set(names), 'Roundtrip bone mismatch'
assert action is not None, 'Animation missing'
lo,hi=map(float,action.frame_range);assert abs((hi-lo)/scene.render.fps-seconds)<.02,(lo,hi,scene.render.fps)
from mathutils.bvhtree import BVHTree
import re
max_err=0;feet=[next(n for n in names if n.endswith(s+'Foot')) for s in ('Left','Right')];wrists=[next(n for n in names if n.endswith(s+'Hand')) for s in ('Left','Right')]
head=next(n for n in names if n.endswith(':Head'));hips=next(n for n in names if n.endswith(':Hips'));tracked=feet+wrists+[head,hips]+[n for n in names if any(d in n for d in ('HandThumb','HandIndex','HandMiddle','HandRing','HandPinky'))]
first=None;first_matrices=None;closure=math.inf;drift={n:0 for n in tracked};floor_values=[];seat_values=[];keyboard_values=[];frames_penetrating=0;vertex_penetrating=0;hits_max={};key_peaks=[]
boxes=sample['proxyBoxes'];solid_boxes=[b for b in boxes if b['name']!='key'];key_boxes=[b for b in boxes if b['name']=='key'];peak_schedule={r['frame']:r for r in sample['sourceKeyPeaks']}
body_meshes=[o for o in scene.objects if o.type=='MESH'];assert len(body_meshes)>0 and all(any(m.type=='ARMATURE' for m in o.modifiers) for o in body_meshes)
# Exact imported original visible furniture meshes, placed at the same
# workstation-relative transforms as native BuildChair and BuildDesk.
furniture_root=native/'SourceAssets'/'OfficeFurniture-v1'
furniture={}
for name,offset in [('chair',Vector((0,0,.48))),('desk',Vector((0,-.91,.76)))]:
 before=set(scene.objects);bpy.ops.import_scene.fbx(filepath=str(furniture_root/('SM_HQ_ErgoChair.fbx' if name=='chair' else 'SM_HQ_Desk.fbx')),use_anim=False)
 objects=[o for o in scene.objects if o not in before and o.type=='MESH'];assert objects
 trees=[]
 for obj in objects:
  m=obj.data;verts=[obj.matrix_world@v.co+offset for v in m.vertices];faces=[tuple(p.vertices) for p in m.polygons]
  trees.append(BVHTree.FromPolygons(verts,faces,all_triangles=False,epsilon=0.0))
 furniture[name]=trees
scene.render.fps=fps;scene.render.fps_base=1
overlaps={name:0 for name in furniture};overlap_frames={name:0 for name in furniture}
for i,row in enumerate(expected_frames):
 f=lo+(hi-lo)*i/steps;scene.frame_set(int(f),subframe=f%1);bpy.context.view_layer.update()
 matrices={n:arm.matrix_world @ arm.pose.bones[n].matrix for n in names}
 actual={n:m.translation.copy() for n,m in matrices.items()}
 if first is None:first=actual;first_matrices={n:m.copy() for n,m in matrices.items()}
 max_err=max(max_err,max((actual[n]-Vector(row[n])).length for n in names))
 for n in tracked:drift[n]=max(drift[n],(actual[n]-first[n]).length)
 if i==steps:closure=max(abs(matrices[n][r][c]-first_matrices[n][r][c]) for n in names for r in range(4) for c in range(4))
 deps=bpy.context.evaluated_depsgraph_get();floor=math.inf;seat=math.inf;keyboard=math.inf;hits_this=0;finger_min={};mesh_trees=[]
 for obj in body_meshes:
  e=obj.evaluated_get(deps);mesh=e.to_mesh()
  try:
   points=[e.matrix_world @ v.co for v in mesh.vertices]
   if i%4==0 or i==steps:
    mesh_trees.append(BVHTree.FromPolygons(points,[tuple(p.vertices) for p in mesh.polygons],all_triangles=False,epsilon=0.0))
   for n,p in enumerate(points):
    x,y,z=p.x,p.z,-p.y;floor=min(floor,y)
    if abs(x)<.245 and abs(z)<.245 and .32<y<.75:seat=min(seat,y)
    if abs(x)<.22 and .635<z<.805 and .77<y<.90:keyboard=min(keyboard,y)
    for b in (boxes if .789<y<.799 and abs(x)<.23 and .63<z<.81 else solid_boxes):
     depth=min(x-b['x0'],b['x1']-x,y-b['y0'],b['y1']-y,z-b['z0'],b['z1']-z)
     if depth>.001:
      hits_this+=1;name=b['name'];hits_max[name]=max(hits_max.get(name,0),depth)
    if i+1 in peak_schedule and .75<y<.90 and any(b['x0']<=x<=b['x1'] and b['z0']<=z<=b['z1'] for b in key_boxes):
     groups=mesh.vertices[n].groups
     if groups:
      strongest=max(groups,key=lambda g:g.weight);name=obj.vertex_groups[strongest.group].name;digit=re.search(r'(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)',name)
      if digit:
       key=digit.group(1)+digit.group(2);finger_min[key]=min(finger_min.get(key,math.inf),y-.798)
  finally:e.to_mesh_clear()
 if hits_this:frames_penetrating+=1;vertex_penetrating+=hits_this
 floor_values.append(floor);seat_values.append(seat);keyboard_values.append(keyboard)
 if i+1 in peak_schedule:
  ref=peak_schedule[i+1];key_peaks.append({'frame':i+1,'digit':ref['digit'],'gap_m':finger_min.get(ref['digit'])})
 if mesh_trees:
  for name,trees in furniture.items():
   total=sum(len(body.overlap(tree)) for body in mesh_trees for tree in trees)
   overlaps[name]=max(overlaps[name],total);overlap_frames[name]+=int(total>0)
round_rest=max(((arm.matrix_world @ arm.data.bones[n].matrix_local).translation-rest[n].translation).length for n in names)
ranges=lambda a:[min(a),max(a)]
result={'source':'original-seated-idle-analytic-ik-v1','target':model_id,'bones':80,'frames':steps+1,'fps':scene.render.fps,'duration_s':(hi-lo)/scene.render.fps,'action':action.name,'rest_error_m':max(rest_errors.values()),'roundtrip_rest_error_m':round_rest,'conversion_pose_error_m':max_pose_error,'roundtrip_pose_error_m':max_err,'external_clip_frames':sample['authoredFrames'],'roundtrip_joint_drift_m':drift,'roundtrip_floor_m':ranges(floor_values),'roundtrip_seat_m':ranges(seat_values),'roundtrip_keyboard_hover_m':ranges(keyboard_values),'roundtrip_key_peaks':key_peaks,'typing_activity':False,'roundtrip_proxy_collision_frames':frames_penetrating,'roundtrip_proxy_penetrating_vertices':vertex_penetrating,'roundtrip_proxy_max_depth_m':hits_max,'roundtrip_visible_furniture_bvh_intersection_max_pairs':overlaps,'roundtrip_visible_furniture_bvh_intersection_frames':overlap_frames,'roundtrip_loop_matrix_delta':closure,'note':'Exact chair-relative floor origin; native actor must not apply standing sole offset. Skin vertex proxy checks use >1mm threshold; BVH actual furniture sampled every fourth frame. No finger-tap schedule; neutral hand/finger stability is measured. No Unreal runtime acceptance yet.'}
result['passed']=scene.render.fps==fps and abs(result['duration_s']-seconds)<.02 and max_err<.003 and round_rest<.003 and not frames_penetrating and all(.001<=x<=.004 for x in floor_values) and all(.479<=x<=.487 for x in seat_values) and not key_peaks and max(drift[n] for n in tracked if n!=head)<.002 and drift[head]>.002 and closure<.001 and not any(overlaps.values())
(out/'original-seated-idle-roundtrip-report.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print('HQ_SEATED_RESULT',json.dumps(result))
assert result['passed'], 'Roundtrip seated work pose failed tolerances'