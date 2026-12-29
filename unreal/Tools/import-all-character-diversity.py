"""Explicit one-commandlet import and verification, no auto-start from native runtime."""
import pathlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
tools=root/'Tools'
for name in ('import-character-diversity.py','import-character-diversity-walk.py','verify-character-diversity.py'):
 p=tools/name
 exec(compile(p.read_text(encoding='utf8'),str(p),'exec'),{'__name__':'__main__','__file__':str(p)})
unreal.log('HQ_DIVERSITY_PIPELINE PASS')