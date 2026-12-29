"""Fresh saved material proof: no writes to assets, only JSON report."""
import pathlib,runpy,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
api=runpy.run_path(str(root/'Tools'/'repair-hq-office-materials.py'),run_name='hq_furniture_material_helpers')
api['verify']()
