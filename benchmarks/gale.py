"""Summarize headed, paired 0.5.1 and 0.5.2 WebGL runs."""
from pathlib import Path
from math import ceil
import json
import csv

folder = Path("output/052/measure")
def sample(file):
    run = json.loads(file.read_text())
    assert run["meta"]["headed"] and "RTX 5060 Laptop" in run["meta"]["device"]
    assert run["args"]["gl"] and run["args"]["width"] == run["actual"][0]
    dt = sorted(row[0] for row in run["frames"])
    return round(len(dt)*1000/sum(dt), 1), round(dt[ceil(.95*len(dt))-1], 2)

with (folder/"comparison.csv").open("w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["scene","resolution","base_fps","base_p95_ms","current_fps","current_p95_ms"])
    for scene in ["zone0","zone1","zone2","zone3","zone4","arena","spin2"]:
        for height in [720,1080]:
            row = [scene,height]
            for variant in ["old","gl"]:
                row.extend(sample(folder/f"quick-{scene}-{height}-0-{variant}.json"))
            writer.writerow(row)
            print(*row)
