import bpy,json,sys,math
from pathlib import Path
from mathutils import Matrix,Vector
src=Path(sys.argv[sys.argv.index('--')+1]);out=src.parent
sample=json.loads(src.read_text(encoding='utf-8')); fps=sample['fps']; cycle=sample['cycleMeters']
model_id=sample['target']; assert model_id in ('andre_casual','arjun_smart','emma_casual','leo_smart','mei_casual','olivia_smart') and out.name==model_id and sample['authoredFrames']==0
file=out/(model_id+'_OriginalWalk_InPlace.fbx')
assert not file.exists(),'Do not overwrite validated source'
bpy.ops.wm.open_mainfile(filepath=str(out/'character.blend'))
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
scene=bpy.context.scene;scene.render.fps=fps;scene.render.fps_base=1;scene.frame_start=1;scene.frame_end=61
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
action=arm.animation_data.action;action.name=model_id+'_OriginalWalk_InPlace'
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
lo,hi=map(float,action.frame_range);assert abs((hi-lo)/scene.render.fps-1)<.02,(lo,hi,scene.render.fps)
max_err=0;planted=[[],[]];feet=[next(n for n in names if n.endswith('LeftFoot')),next(n for n in names if n.endswith('RightFoot'))]
min_floor=math.inf;max_floor=-math.inf
for i,row in enumerate(expected_frames):
 f=lo+(hi-lo)*i/60;scene.frame_set(int(f),subframe=f%1);bpy.context.view_layer.update()
 actual={n:(arm.matrix_world @ arm.pose.bones[n].matrix).translation for n in names}
 max_err=max(max_err,max((actual[n]-Vector(row[n])).length for n in names))
 for k,n in enumerate(feet):
  p=(i/60+k*.5)%1
  if p<.6:planted[k].append(-actual[n].y+cycle*p)
 if i%5==0:
  deps=bpy.context.evaluated_depsgraph_get();floor=math.inf
  for obj in scene.objects:
   if obj.type!='MESH':continue
   e=obj.evaluated_get(deps);mesh=e.to_mesh()
   try:floor=min(floor,min((e.matrix_world @ v.co).z for v in mesh.vertices))
   finally:e.to_mesh_clear()
  min_floor=min(min_floor,floor);max_floor=max(max_floor,floor)
drift=[max(p)-min(p) for p in planted]
round_rest=max((arm.matrix_world @ arm.data.bones[n].matrix_local).translation.__sub__(rest[n].translation).length for n in names)
result={'source':'original-analytic-ik-v1','target':model_id+' exact clean baseline','bones':80,'frames':61,'fps':scene.render.fps,'duration_s':(hi-lo)/scene.render.fps,'action':action.name,'cycle_m':cycle,'rest_error_m':max(rest_errors.values()),'roundtrip_rest_error_m':round_rest,'conversion_pose_error_m':max_pose_error,'roundtrip_pose_error_m':max_err,'external_clip_frames':sample['authoredFrames'],'source_radius_m':sample['sourceRadius'],'source_planted_ankle_drift_m':sample['sourceDrift'],'roundtrip_planted_ankle_drift_m':drift,'roundtrip_floor_m':[min_floor,max_floor],'passed':max_err<.003 and round_rest<.003 and max(drift)<.007 and min_floor>.014 and max_floor<.024,'note':'In-place clip; apply cycle_m translation per cycle in Unreal. Blender FBX roundtrip only; Unreal import and animation playback not yet tested.'}
(out/'original-walk-roundtrip-report.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print('HQ_WALK_RESULT',json.dumps(result))
assert result['passed'], 'Roundtrip gait failed tolerances'
