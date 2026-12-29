import json,pathlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
tmp=root/"Saved"/"ElifMaterialStage"
dest="/Game/Characters/ElifPilot"
textures=dest+"/Textures"
reuse_textures=unreal.EditorAssetLibrary.does_directory_exist(textures)
mesh=unreal.EditorAssetLibrary.load_asset(dest+"/SK_ElifPilot")
if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError("Saved skeletal mesh unavailable")
mapping={"f020_head":("f020_head_color","f020_head_normal","f020_head_rough"),"f020_body":("f020_body_color","f020_body_normal","f020_body_rough"),"f020_opacity":("f020_opacity_color",None,None),"Shoes":("f001_body_color","f001_body_normal","f001_body_rough")}
tasks=[]
for name in sorted({x for t in mapping.values() for x in t if x}):
    src=tmp/(name+".png")
    if not src.is_file():raise RuntimeError("Missing decoded texture "+name)
    t=unreal.AssetImportTask()
    for key,val in {"filename":str(src),"destination_path":textures,"destination_name":name,"automated":True,"replace_existing":False,"save":True}.items():t.set_editor_property(key,val)
    tasks.append(t)
if not reuse_textures: unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks)
tex={}
for name in sorted({x for t in mapping.values() for x in t if x}):
    a=unreal.EditorAssetLibrary.load_asset(textures+"/"+name)
    if not isinstance(a,unreal.Texture2D):raise RuntimeError("Texture import failed "+name)
    if name.endswith("_normal"):
        a.set_editor_property("compression_settings",unreal.TextureCompressionSettings.TC_NORMALMAP)
        a.set_editor_property("srgb",False)
    elif name.endswith("_rough"):
        a.set_editor_property("compression_settings",unreal.TextureCompressionSettings.TC_MASKS)
        a.set_editor_property("srgb",False)
    unreal.EditorAssetLibrary.save_loaded_asset(a,only_if_is_dirty=False)
    tex[name]=a
bindings=[]
lib=unreal.MaterialEditingLibrary
for matname,(base,norm,rough) in mapping.items():
    m=unreal.EditorAssetLibrary.load_asset(dest+"/"+matname)
    if not isinstance(m,unreal.Material):raise RuntimeError("Missing material "+matname)
    lib.delete_all_material_expressions(m)
    m.set_editor_property("two_sided",True)
    def sample(name,y,stype=None):
        n=lib.create_material_expression(m,unreal.MaterialExpressionTextureSample,-500,y)
        n.set_editor_property("texture",tex[name])
        if stype is not None:n.set_editor_property("sampler_type",stype)
        return n
    b=sample(base,-180)
    if not lib.connect_material_property(b,"RGB",unreal.MaterialProperty.MP_BASE_COLOR):raise RuntimeError("Base bind failed")
    if norm:
        n=sample(norm,200,unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        if not lib.connect_material_property(n,"RGB",unreal.MaterialProperty.MP_NORMAL):raise RuntimeError("Normal bind failed")
    if rough:
        rr=sample(rough,540,unreal.MaterialSamplerType.SAMPLERTYPE_MASKS)
        if not lib.connect_material_property(rr,"G",unreal.MaterialProperty.MP_ROUGHNESS):raise RuntimeError("Roughness bind failed")
    else:
        c=lib.create_material_expression(m,unreal.MaterialExpressionConstant,-350,500)
        c.set_editor_property("r",0.6)
        lib.connect_material_property(c,"",unreal.MaterialProperty.MP_ROUGHNESS)
    if matname=="f020_opacity":
        m.set_editor_property("blend_mode",unreal.BlendMode.BLEND_MASKED)
        m.set_editor_property("opacity_mask_clip_value",0.30)
        if not lib.connect_material_property(b,"A",unreal.MaterialProperty.MP_OPACITY_MASK):raise RuntimeError("Alpha bind failed")
    # Deferred shader compilation: nullrhi cannot compile. Material graph saved and verified separately.
    unreal.EditorAssetLibrary.save_loaded_asset(m,only_if_is_dirty=False)
    bindings.append({"material":matname,"base":base,"normal":norm,"roughness":rough,"alpha":"masked provisional" if matname=="f020_opacity" else "opaque"})
c=unreal.new_object(unreal.SkeletalMeshComponent)
c.set_skeletal_mesh_asset(mesh)
bones=c.get_num_bones()
result={"skeletal_asset":mesh.get_path_name(),"bone_count":bones,"root_bone":str(c.get_bone_name(0)),"texture_count":len(tex),"material_bindings":bindings,"status":"materials wired; visual and retarget acceptance pending"}
try:
    bb=mesh.get_bounds()
    result["extent_cm"]=[bb.box_extent.x,bb.box_extent.y,bb.box_extent.z]
    result["center_cm"]=[bb.origin.x,bb.origin.y,bb.origin.z]
except Exception as e:result["bounds_api_unavailable"]=str(e)
(root/"Saved"/"ElifUnrealImport.json").write_text(json.dumps(result,indent=2,default=str),encoding="utf8")
unreal.log("AHQ_MATERIAL_IMPORT "+json.dumps(result,default=str))
if bones<60 or len(tex)!=10 or len(bindings)!=4:raise RuntimeError("Incomplete import")
