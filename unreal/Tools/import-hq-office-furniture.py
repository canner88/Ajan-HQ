"""Manual editor-only import of verified original furniture; never auto-dispatch."""
import json, hashlib, pathlib, runpy, unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source=root/'SourceAssets'/'OfficeFurniture-v1'
dest='/Game/Office/FurnitureV1'
result_path=root/'Saved'/'HQOfficeFurnitureImport-v1.json'
report=json.loads((source/'report.json').read_text(encoding='utf-8'))
if not report.get('passed') or len(report.get('files',[]))!=5:
    raise RuntimeError('Expected verified five-asset Blender report')
if unreal.EditorAssetLibrary.does_directory_exist(dest):
    raise RuntimeError('Destination already exists; preserve previous import')
for row in report['files']:
    path=source/row['file']
    if path.parent!=source or path.suffix.lower()!='.fbx' or hashlib.sha256(path.read_bytes()).hexdigest()!=row['sha256']:
        raise RuntimeError('Source artifact mismatch: '+row['file'])

def make_task(path,name,options=None):
    task=unreal.AssetImportTask()
    task.set_editor_property('filename',str(path))
    task.set_editor_property('destination_path',dest)
    task.set_editor_property('destination_name',name)
    task.set_editor_property('automated',True)
    task.set_editor_property('replace_existing',False)
    task.set_editor_property('save',True)
    if options is not None:
        task.set_editor_property('factory',unreal.FbxFactory())
        task.set_editor_property('options',options)
    return task

tasks=[]
for row in report['files']:
    ui=unreal.FbxImportUI()
    ui.set_editor_property('automated_import_should_detect_type',False)
    ui.set_editor_property('mesh_type_to_import',unreal.FBXImportType.FBXIT_STATIC_MESH)
    ui.set_editor_property('import_as_skeletal',False)
    ui.set_editor_property('import_mesh',True)
    ui.set_editor_property('import_animations',False)
    ui.set_editor_property('import_materials',True)
    ui.set_editor_property('import_textures',True)
    data=ui.get_editor_property('static_mesh_import_data')
    data.set_editor_property('combine_meshes',True)
    data.set_editor_property('auto_generate_collision',False)
    data.set_editor_property('import_uniform_scale',1.0)
    data.set_editor_property('convert_scene',True)
    data.set_editor_property('convert_scene_unit',True)
    data.set_editor_property('force_front_x_axis',True)
    tasks.append(make_task(source/row['file'],row['name'],ui))

unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks)
# Set actual instanced-mesh usage and authored PBR inputs during first import.
runpy.run_path(str(root/'Tools'/'repair-hq-office-materials.py'),run_name='hq_furniture_material_helpers')['repair']()
assets=[str(x) for x in unreal.EditorAssetLibrary.list_assets(dest,recursive=True,include_folder=False)]
loaded={}
for ref in assets:
    a=unreal.EditorAssetLibrary.load_asset(ref)
    if a:loaded[a.get_name()]=a
rows=[]
for expected in report['files']:
    name=expected['name'];a=loaded.get(name)
    row={'name':name,'imported':isinstance(a,unreal.StaticMesh)}
    if not row['imported']:
        row['passed']=False;rows.append(row);continue
    row['asset']=a.get_path_name()
    try:
        b=a.get_bounding_box()
        bounds=[[b.min.x,b.min.y,b.min.z],[b.max.x,b.max.y,b.max.z]]
    except Exception:
        b=a.get_bounds()
        bounds=[[b.origin.x-b.box_extent.x,b.origin.y-b.box_extent.y,b.origin.z-b.box_extent.z],
                [b.origin.x+b.box_extent.x,b.origin.y+b.box_extent.y,b.origin.z+b.box_extent.z]]
    bounds=[[float(q) for q in a] for a in bounds]
    row['bounds_cm']=bounds
    want=[[v*100 for v in x] for x in expected['logical']['bounds_m']]
    mirror=[[want[0][0],-want[1][1],want[0][2]],[want[1][0],-want[0][1],want[1][2]]]
    row['expected_logical_bounds_cm']=want
    row['max_bound_error_cm']=min(max(abs(bounds[i][j]-w[i][j]) for i in range(2) for j in range(3)) for w in [want,mirror])
    mats=a.get_editor_property('static_materials')
    row['slot_names']=[str(x.get_editor_property('material_slot_name')) for x in mats]
    row['material_names']=[x.get_editor_property('material_interface').get_name() if x.get_editor_property('material_interface') else '' for x in mats]
    wanted=set(expected['logical']['materials'])
    row['slots_verified']=wanted.issubset(set(row['slot_names'])|set(row['material_names']))
    row['passed']=row['max_bound_error_cm']<.3 and row['slots_verified']
    rows.append(row)

texture=[a.get_path_name() for a in loaded.values() if isinstance(a,unreal.Texture2D) and 'HQ_Oak_Original' in a.get_name()]
saved=unreal.EditorAssetLibrary.save_directory(dest,only_if_is_dirty=False,recursive=True)
result={'source':'Original OfficeFurniture-v1 (Blender roundtrip verified)','destination':dest,'assets':assets,'meshes':rows,'oak_texture_paths':texture,'saved':bool(saved),'passed':bool(saved and len(rows)==5 and all(r['passed'] for r in rows) and texture),'note':'FBX import dimensions, material slots and oak texture only. Inspect orientation/texture assignment, collision and rendered quality before replacing procedural visuals. No scene integration.'}
result_path.write_text(json.dumps(result,indent=2),encoding='utf-8')
unreal.log('AHQ_OFFICE_FURNITURE_IMPORT '+json.dumps(result))
if not result['passed']:
    raise RuntimeError('Furniture import failed the dimension/material/texture evidence gate; preserve report and imported assets for inspection, do not activate')


