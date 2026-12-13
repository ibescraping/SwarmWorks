export function agentSource(endpoint: string, token: string) {
return `#!/usr/bin/env python3
# Run only inside a container you own and intend to control.
# Requires Python 3; optional psutil adds CPU/memory telemetry.
import concurrent.futures, json, os, socket, subprocess, time, urllib.request
ENDPOINT = ${JSON.stringify(endpoint)}
TOKEN = ${JSON.stringify(token)}
try:
    import psutil
except ImportError:
    psutil = None

def post(payload):
    req = urllib.request.Request(ENDPOINT, data=json.dumps(payload).encode(), headers={"Content-Type":"application/json", "Authorization":"Bearer " + TOKEN})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)

def execute(job):
    # No automatic re-execution: a lost result must be investigated by the operator.
    import tempfile
    with tempfile.TemporaryFile() as output:
        result = subprocess.run(job["command"], shell=True, stdout=output, stderr=subprocess.STDOUT)
        output.seek(0, 2)
        length = output.tell()
        output.seek(max(0, length - 60000))
        text = output.read().decode(errors="replace")
    return {"commandId":job["id"], "output":text, "exitCode":result.returncode}

pool = concurrent.futures.ThreadPoolExecutor(max_workers=1)
pending = None
result_payload = None
print("Swarm agent started. Press Ctrl+C to stop.")
while True:
    try:
        if pending and pending.done():
            result_payload = pending.result()
            pending = None
        if result_payload:
            post(result_payload)
            result_payload = None
        # A heartbeat requests one command only while the worker is idle.
        if pending is None and result_payload is None:
            reply = post({"hostname":socket.gethostname(), "cpu":psutil.cpu_percent() if psutil else None, "memory":psutil.virtual_memory().percent if psutil else None})
            jobs = reply.get("commands", [])
            if jobs:
                pending = pool.submit(execute, jobs[0])
    except KeyboardInterrupt:
        break
    except Exception as error:
        print("Controller unavailable:", type(error).__name__, flush=True)
    time.sleep(15)
`;
}