"""Repair only our eleven original furniture materials; never touch shared/character assets."""
import json,pathlib,unreal
ROOT=pathlib.Path(unreal.Paths.project_dir()).resolve()
BASE='/Game/Office/FurnitureV1/'
LIB=unreal.MaterialEditingLibrary
# Exact original authored constants from Tools/generate-hq-office-assets.py.
# Oak base color uses original generated image, not an approximation.
SPECS={
 'M_HQ_NaturalOak':((.42,.205,.076),.42,0.0,True),
 'M_HQ_OakEdge':((.30,.13,.045),.47,0.0,False),
 'M_HQ_PowderCoat':((.031,.036,.041),.49,.35,False),
 'M_HQ_CharcoalFabric':((.07,.079,.087),.88,0.0,False),
 'M_HQ_BreathableMesh':((.048,.056,.062),.89,0.0,False),
 'M_HQ_Nylon':((.021,.025,.031),.58,0.0,False),
 'M_HQ_BrushedAlloy':((.44,.49,.52),.30,.80,False),
 'M_HQ_Rubber':((.019,.021,.023),.92,0.0,False),
 'M_HQ_MatteScreen':((.025,.045,.061),.27,0.0,False),
 'M_HQ_MonitorHousing':((.023,.028,.035),.43,0.0,False),
 'M_HQ_DisplayMark':((.19,.28,.34),.55,0.0,False),
}
TEX_NAME='HQ_Oak_Original'

def load_materials():
    result={}
    for name in SPECS:
        m=unreal.EditorAssetLibrary.load_asset(BASE+name)
        if not isinstance(m,unreal.Material):
            raise RuntimeError('Missing expected owned furniture material '+name)
        if str(m.get_path_name())!=BASE+name+'.'+name:
            raise RuntimeError('Unexpected material destination '+str(m.get_path_name()))
        result[name]=m
    tex=unreal.EditorAssetLibrary.load_asset(BASE+TEX_NAME)
    if not isinstance(tex,unreal.Texture2D) or str(tex.get_path_name())!=BASE+TEX_NAME+'.'+TEX_NAME:
        raise RuntimeError('Original oak image missing; do not substitute')
    return result,tex

def enable_instancing(m):
    # UE 5.7+ exposes the usage property as read-only; the documented
    # MaterialEditingLibrary.set_base_material_usage is the current setter.
    # Retain old public setter/property fallbacks for older local executors.
    usage=unreal.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES
    if hasattr(LIB,'set_base_material_usage'):
        LIB.set_base_material_usage(m,usage,True)
    elif hasattr(LIB,'set_material_usage'):
        LIB.set_material_usage(m,usage)
    else:
        m.set_editor_property('used_with_instanced_static_meshes',True)
    if not bool(m.get_editor_property('used_with_instanced_static_meshes')):
        raise RuntimeError('Instancing usage flag did not persist in memory for '+str(m.get_name()))

def connect(node,output,mprop):
    if not LIB.connect_material_property(node,output,mprop):
        raise RuntimeError('Failed to connect material property '+str(mprop))

def constant(m,value,y,mprop):
    x=LIB.create_material_expression(m,unreal.MaterialExpressionConstant,-450,y)
    x.set_editor_property('r',float(value))
    connect(x,'',mprop)

def repair():
    mats,tex=load_materials()
    saved=[]
    for name,m in mats.items():
        color,rough,metal,use_texture=SPECS[name]
        enable_instancing(m)
        # All eleven graphs are original generated furniture assets. Restore
        # the precise authored PBR meanings rather than relying on FBX's
        # generic diffuse/specular interpretation. Existing oak image unmodified.
        LIB.delete_all_material_expressions(m)
        if use_texture:
            node=LIB.create_material_expression(m,unreal.MaterialExpressionTextureSample,-650,-180)
            node.set_editor_property('texture',tex)
            connect(node,'RGB',unreal.MaterialProperty.MP_BASE_COLOR)
        else:
            node=LIB.create_material_expression(m,unreal.MaterialExpressionConstant3Vector,-450,-180)
            node.set_editor_property('constant',unreal.LinearColor(float(color[0]),float(color[1]),float(color[2]),1.0))
            connect(node,'',unreal.MaterialProperty.MP_BASE_COLOR)
        constant(m,rough,80,unreal.MaterialProperty.MP_ROUGHNESS)
        constant(m,metal,220,unreal.MaterialProperty.MP_METALLIC)
        # The runtime shader is compiled during the coordinated native RHI
        # launch; no forced shader farm from this scripted null-RHI import.
        ok=bool(unreal.EditorAssetLibrary.save_loaded_asset(m,only_if_is_dirty=False))
        if not ok:raise RuntimeError('Could not save '+name)
        saved.append(name)
    verify('HQOfficeFurnitureMaterialsRepair-v1.json',saved=saved)

def verify(filename='HQOfficeFurnitureMaterialsReopen-v1.json',saved=None):
    mats,tex=load_materials()
    rows=[]
    for name,m in mats.items():
        expected_color,expected_rough,expected_metal,use_texture=SPECS[name]
        base=LIB.get_material_property_input_node(m,unreal.MaterialProperty.MP_BASE_COLOR)
        rough=LIB.get_material_property_input_node(m,unreal.MaterialProperty.MP_ROUGHNESS)
        metal=LIB.get_material_property_input_node(m,unreal.MaterialProperty.MP_METALLIC)
        color=None;texture_path=None;actual_rough=None;actual_metal=None;errors=[]
        try:
            if use_texture:
                actual_tex=base.get_editor_property('texture') if base else None
                texture_path=str(actual_tex.get_path_name()) if actual_tex else None
            elif base:
                val=base.get_editor_property('constant')
                color=[float(val.r),float(val.g),float(val.b)]
        except Exception as e:errors.append('base: '+str(e))
        try:
            if rough:actual_rough=float(rough.get_editor_property('r'))
        except Exception as e:errors.append('roughness: '+str(e))
        try:
            if metal:actual_metal=float(metal.get_editor_property('r'))
        except Exception as e:errors.append('metallic: '+str(e))
        flag=bool(m.get_editor_property('used_with_instanced_static_meshes'))
        base_ok=(texture_path==str(tex.get_path_name())) if use_texture else bool(color and max(abs(color[i]-expected_color[i]) for i in range(3))<.0001)
        rough_ok=actual_rough is not None and abs(actual_rough-expected_rough)<.0001
        metal_ok=actual_metal is not None and abs(actual_metal-expected_metal)<.0001
        rows.append({'name':name,'path':str(m.get_path_name()),'instanced_static_meshes':flag,
                     'base_color':color,'expected_base_color':list(expected_color) if not use_texture else None,
                     'base_texture':texture_path,'expected_texture':str(tex.get_path_name()) if use_texture else None,
                     'roughness':actual_rough,'expected_roughness':expected_rough,'metallic':actual_metal,
                     'expected_metallic':expected_metal,'errors':errors,
                     'passed':bool(flag and base_ok and rough_ok and metal_ok and not errors)})
    result={'schema':'hq.furniture.materials.v1','mode':'repair-and-read' if saved is not None else 'fresh-read-only',
            'saved_materials':list(saved) if saved is not None else None,'material_count':len(rows),
            'original_oak_texture':str(tex.get_path_name()),'materials':rows,
            'passed':bool(len(rows)==11 and all(r['passed'] for r in rows)),
            'note':'Verified actual UMaterial usage flag and base/roughness/metallic graph inputs. Runtime shader compilation and RTX rendering still separate checks.'}
    (ROOT/'Saved'/filename).write_text(json.dumps(result,indent=2),encoding='utf-8')
    unreal.log('AHQ_FURNITURE_MATERIALS '+json.dumps(result))
    if not result['passed']:raise RuntimeError('One or more own furniture materials failed actual graph/usage proof')
    return result

if __name__=='__main__':
    repair()

