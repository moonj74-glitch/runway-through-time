"""Runs the RTv5 Appendix A.3 reference script (unchanged) on looks read from stdin, for a differential test.
Usage: python3 -I reference-harness.py fixtures.json < looks.json"""
import json, sys, os, types
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'rtv5-appendix-a3-scorer2.py')).read()
src = src.split("if __name__=='__main__':")[0]
mod = types.ModuleType('scorer2')
sys.argv = [sys.argv[0], sys.argv[1]]
exec(compile(src, 'scorer2.py', 'exec'), mod.__dict__)
looks = json.load(sys.stdin)
out = []
for l in looks:
    r = mod.total(l['items'], mod.BR[l['brief']])
    out.append(r)
json.dump(out, sys.stdout)
