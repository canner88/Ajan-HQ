"""Read-only fresh Unreal furniture verification; no import, save or asset edits."""
import json,hashlib,pathlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
base='/Game/Office/FurnitureV1/'
src=root/'SourceAssets'/'OfficeFurniture-v1'
source=json.loads((src/'report.json').read_text(encoding='utf-8'))
rows=[]
for expected in source['files']:
    name=expected['name']
    path=src/expected['file']
    checksum_ok=hashlib.sha256(path.read_bytes()).hexdigest()==expected['sha256']
    mesh=unreal.EditorAssetLibrary.load_asset(base+name)
    if not isinstance(mesh,unreal.StaticMesh):
        rows.append({'name':name,'loaded':False,'source_sha_ok':bool(checksum_ok),'passed':False})
        continue
    try:
        b=mesh.get_bounding_box()
        bounds=[[float(b.min.x),float(b.min.y),float(b.min.z)],[float(b.max.x),float(b.max.y),float(b.max.z)]]
    except Exception:
        b=mesh.get_bounds()
        bounds=[[float(b.origin.x-b.box_extent.x),float(b.origin.y-b.box_extent.y),float(b.origin.z-b.box_extent.z)],
                [float(b.origin.x+b.box_extent.x),float(b.origin.y+b.box_extent.y),float(b.origin.z+b.box_extent.z)]]
    want=[[float(v)*100 for v in p] for p in expected['logical']['bounds_m']]
    mirror=[[want[0][0],-want[1][1],want[0][2]],[want[1][0],-want[0][1],want[1][2]]]
    max_error=min(max(abs(bounds[i][j]-w[i][j]) for i in range(2) for j in range(3)) for w in [want,mirror])
    slots=[]
    for mat in mesh.get_editor_property('static_materials'):
        interface=mat.get_editor_property('material_interface')
        slots.append({'slot':str(mat.get_editor_property('material_slot_name')),
                      'material':str(interface.get_name()) if interface else '',
                      'material_path':str(interface.get_path_name()) if interface else ''})
    expected_names=set(expected['logical']['materials'])
    slot_names=set(x['slot'] for x in slots)|set(x['material'] for x in slots)
    slots_ok=expected_names.issubset(slot_names) and all(x['material'] for x in slots)
    row={'name':name,'asset_path':str(mesh.get_path_name()),'loaded':True,'source_sha_ok':bool(checksum_ok),
         'bounds_cm':bounds,'expected_cm':want,'max_bound_error_cm':float(max_error),
         'origin_relative_to_bounds_cm':[float(-bounds[0][i]) for i in range(3)],
         'slot_names':slots,'slots_ok':bool(slots_ok),'passed':bool(checksum_ok and slots_ok and max_error<.3)}
    rows.append(row)
oak=unreal.EditorAssetLibrary.load_asset(base+'M_HQ_NaturalOak')
tex=unreal.EditorAssetLibrary.load_asset(base+'HQ_Oak_Original')
bound=None
error=None
try:
    expr=unreal.MaterialEditingLibrary.get_material_property_input_node(oak,unreal.MaterialProperty.MP_BASE_COLOR)
    if expr:
        bound=expr.get_editor_property('texture')
except Exception as e:
    error=str(e)
texture_path=str(tex.get_path_name()) if isinstance(tex,unreal.Texture2D) else None
binding_path=str(bound.get_path_name()) if bound else None
texture_ok=bool(texture_path and binding_path==texture_path)
result={'schema':'hq.office-furniture-reopen.v1','mesh_count':sum(int(r['loaded']) for r in rows),
        'meshes':rows,'oak_texture':texture_path,'oak_base_color_texture':binding_path,
        'oak_binding_error':error,'oak_binding_ok':texture_ok,
        'passed':bool(len(rows)==5 and all(r['passed'] for r in rows) and texture_ok),
        'note':'Fresh saved asset read, actual UE dimensions, origin-relative bounds, named materials and oak base color link; not native rendered quality or collision acceptance.'}
(root/'Saved'/'HQOfficeFurnitureReopen-v1.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
unreal.log('AHQ_FURNITURE_REOPEN '+json.dumps(result))
if not result['passed']:raise RuntimeError('Furniture fresh verification failed: inspect actual bounds and material links')
