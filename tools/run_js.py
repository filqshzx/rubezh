"""Run project JS with Node, or the bundled Electron in Node mode (no game launch).
Usage: py tools/run_js.py build.mjs
No archives or packaged application files are modified by this launcher.
"""
import os
from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
runtime = shutil.which('node')
env = os.environ.copy()
if not runtime:
    candidates = sorted(root.glob('Rubezh*_win64/Rubezh2022/Rubezh2022.exe'), reverse=True)
    if not candidates:
        sys.exit('Node.js not found. Install Node.js LTS, reopen the terminal and retry.')
    runtime = str(candidates[0])
    env['ELECTRON_RUN_AS_NODE'] = '1'
if len(sys.argv) < 2:
    sys.exit('Usage: py tools/run_js.py <script.js or --version> [arguments]')
result = subprocess.run([runtime, *sys.argv[1:]], cwd=root, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
print(result.stdout, end='')
print(result.stderr, end='', file=sys.stderr)
sys.exit(result.returncode)
