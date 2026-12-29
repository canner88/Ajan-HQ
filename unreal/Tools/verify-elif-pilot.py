import unreal,json,pathlib
root=pathlib.Path(unreal.Paths.project_dir()).resolve();base="/Game/Characters/ElifPilot/"
mesh=unreal.EditorAssetLibrary.load_asset(base+"SK_ElifPilot")
if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError("Mesh missing")
c=unreal.new_object(unreal.SkeletalMeshComponent);c.set_skeletal_mesh_asset(mesh)
slots=[]
for mat in mesh.get_editor_property("materials"):
    i=mat.get_editor_property("material_interface")
    slots.append(i.get_name() if i else None)
expected={"f020_head":"f020_head_color","f020_body":"f020_body_color","f020_opacity":"f020_opacity_color","Shoes":"f001_body_color"}
lib=unreal.MaterialEditingLibrary
details=[]
for name,texname in expected.items():
    m=unreal.EditorAssetLibrary.load_asset(base+name)
    expr=lib.get_material_property_input_node(m,unreal.MaterialProperty.MP_BASE_COLOR)
    tex=expr.get_editor_property("texture") if expr else None
    details.append({"material":name,"color":tex.get_name() if tex else None,"expected":texname})
bounds=mesh.get_bounds();height=bounds.box_extent.z*2
bones=c.get_num_bones()
passed=bones==81 and 171<height<176 and set(slots)==set(expected) and all(x["color"]==x["expected"] for x in details)
r={"passed":passed,"bones":bones,"root":str(c.get_bone_name(0)),"height_cm":height,"material_slots":slots,"reopened_color_bindings":details,"note":"Fresh editor re-read, not a visual rating or animation test"}
(root/"Saved"/"ElifUnrealReopenQA.json").write_text(json.dumps(r,indent=2),encoding="utf8")
unreal.log("AHQ_ELIF_REOPEN "+json.dumps(r))
if not passed:raise RuntimeError("Reopen failed")
