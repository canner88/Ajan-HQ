"""Explicit one-commandlet Wave2 importer. Refuses existing destinations."""
import pathlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
for name in ('import-character-wave2.py','import-character-wave2-motion.py','verify-character-wave2.py'):
 p=root/'Tools'/name
 exec(compile(p.read_text(encoding='utf8'),str(p),'exec'),{'__name__':'__main__','__file__':str(p)})
unreal.log('HQ_CHARACTER_WAVE2_PIPELINE PASS')