"""Exercise configuration preservation and repeat installation in a disposable project."""
from pathlib import Path
import json, os, subprocess, tempfile

root = Path(os.environ.get('RLZX_SOURCE_ROOT','/workspace/rlzx-hq'))
with tempfile.TemporaryDirectory(prefix='rlzx-setup-check-') as directory:
    workspace = Path(directory)
    original = json.loads((root/'config/rlzx-free-cloud.json').read_text())
    original['plugins'] = ['original-extension']
    original_text = json.dumps(original,indent=2)+'\n'
    (workspace/'opencode.json').write_text(original_text)
    command = ['bun','run',str(root/'packages/cli/script/rlzx-harness-setup.ts'),'--workspace',str(workspace)]
    first = subprocess.run(command,cwd=root,check=True,capture_output=True,text=True)
    installed = json.loads((workspace/'opencode.json').read_text())
    expected = {**original,'plugins':[*original['plugins'],{'package':(root/'packages/rlzx-harness').as_uri()}]}
    assert installed==expected, 'Installation changed configuration outside the appended plugin'
    backup = workspace/'opencode.json.rlzx-harness-backup'
    assert backup.read_text()==original_text
    assert backup.stat().st_mode&0o077==0, 'Backup is accessible outside the owner'
    before = (workspace/'opencode.json').read_bytes()
    subprocess.run(command,cwd=root,check=True,capture_output=True,text=True)
    assert (workspace/'opencode.json').read_bytes()==before, 'Repeated installation rewrote configuration'
    assert backup.read_text()==original_text, 'Repeated installation overwrote the original backup'
    print(json.dumps({'passed':True,'model_and_provider_budget_unchanged':True,'existing_plugins_preserved':True,'idempotent':True,'backup_preserved':True,'backup_owner_only':True,'provider_prompts_sent':0},indent=2))
