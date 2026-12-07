"""Build a single Foundry character pack using the signed-in Codex image tool."""
import hashlib
import io
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime
import zipfile

from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parent
def report(message):
    with (ROOT/"produccion.log").open("a", encoding="utf-8") as log:
        log.write(f"[{datetime.now():%Y-%m-%d %H:%M:%S}] {message}\n")
    print(message, flush=True)


def run_board(args, prompt, name, indices):
    label = f"{name}.webp | cuadros {indices[0]}-{indices[-1]}"
    report("Dibujando " + label)
    started = time.monotonic()
    with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, encoding="utf-8", errors="replace") as process:
        try:
            while True:
                try:
                    output, _ = process.communicate(prompt, timeout=20)
                    break
                except subprocess.TimeoutExpired:
                    prompt = None
                    seconds = int(time.monotonic()-started)
                    report(f"Esperando a Codex: {label} ({seconds} s)")
        except BaseException:
            process.kill()
            process.communicate()
            raise
    if process.returncode:
        errors = []
        for line in output.splitlines():
            if line.startswith("{"):
                try:
                    entry = json.loads(line)
                    if entry.get("type") in ("error", "turn.failed"):
                        failure = entry.get("message") or entry.get("error")
                        errors.append(str(failure))
                except ValueError:
                    pass
            elif any(word in line.lower() for word in ("error", "denied", "denegado", "failed")):
                errors.append(line[-400:])
        detail = " ".join(errors)[-1200:] or f"exit {process.returncode}"
        raise RuntimeError("Codex se detuvo. " + detail)
    return output


DIRECTIONS = "s se e ne n nw w sw".split()
GROUPS = [
    *DIRECTIONS, "idle-live-s", "idle-live-n", "wound-s", "wound-n", "health",
    "status-senses", "status-control", "status-ground", "status-vital", "status-mind",
    "status-tactics", "stone", "shock", "combat-melee", "combat-ranged", "combat-dodge",
    "combat-magic1", "combat-magic2", "standing", "run", "tired", "hurt", "down",
    "recover", "condition", "spell",
]
# Single-frame fallback clips reuse the matching approved key pose.
SINGLES = {
    "standing": ("s", 16), "run": ("s", 2), "tired": ("wound-s", 0),
    "hurt": ("health", 0), "down": ("health", 11), "recover": ("health", 15),
    "condition": ("status-control", 1),
}


def layout(name, motion):
    if name in DIRECTIONS:
        return motion["directionalCell"], [*motion["walk"], *motion["special"]["crouchWalk"],
                                           motion["idle"], motion["special"]["crouchIdle"]]
    sheets = {**motion["postures"]["sheets"], **motion["health"]["sheets"], **motion["combat"]["sheets"]}
    key = next((k for k, value in sheets.items() if value == name + ".webp"), None)
    if not key:
        return 512, [0]
    custom = motion["special"]["layouts"].get(key, {})
    size = custom.get("cell", motion["cell"])
    count = {"health": 35, "shock": 7, "stone": 3, "neutral-focus": 1,
             "live-n": 64, "live-s": 64, "wound-n": 48, "wound-s": 48,
             "melee": 12, "ranged": 12, "dodge": 12, "magic1": 16, "magic2": 16}.get(key, 9)
    return size, list(range(count))


def tile(sheet, cell, i):
    cols = sheet.width // cell
    x, y = (i % cols) * cell, (i // cols) * cell
    return sheet.crop((x, y, x + cell, y + cell))


def inspect_frame(frame):
    alpha = frame.getchannel("A")
    hist = alpha.histogram()
    if hist[0] < frame.width * frame.height * .04 or sum(hist[64:]) < frame.width * frame.height * .012:
        raise ValueError("Frame is empty or lacks a transparent margin")
    box = alpha.point(lambda v: 255 if v >= 80 else 0).getbbox()
    if not box or (box[0] == 0 and box[2] == frame.width and box[1] == 0 and box[3] == frame.height):
        raise ValueError("The artwork fills all four edges of its cell")


def validate(image, dims, cell, indices):
    if list(image.size) != dims:
        raise ValueError("Incorrect sheet dimensions")
    signatures = set()
    for i in indices:
        pose = tile(image, cell, i)
        inspect_frame(pose)
        signatures.add(hashlib.sha256(pose.tobytes()).digest())
    if len(indices) > 1 and len(signatures) == 1:
        raise ValueError("All required animation poses are identical")


def atomic_image(image, path, fmt):
    tmp = path.with_suffix(".tmp")
    image.save(tmp, format=fmt, lossless=True, method=3)
    os.replace(tmp, path)


def split_board(image, columns, rows, count, cell, pixel):
    frames = []
    for i in range(count):
        x, y = i % columns, i // columns
        frame = image.crop((round(x * image.width / columns), round(y * image.height / rows),
                            round((x+1) * image.width / columns), round((y+1) * image.height / rows)))
        if frame.getchannel("A").getextrema()[0] == 255:
            # Clear only connected flat white at the corners; preserve enclosed white costume details.
            for corner in [(0,0), (frame.width-1,0), (0,frame.height-1), (frame.width-1,frame.height-1)]:
                if min(frame.getpixel(corner)[:3]) >= 245:
                    ImageDraw.floodfill(frame, corner, (0,0,0,0), thresh=14)
        inspect_frame(frame)
        scaled = ImageOps.contain(frame, (cell,cell), Image.Resampling.NEAREST if pixel else Image.Resampling.LANCZOS)
        out = Image.new("RGBA",(cell,cell))
        out.paste(scaled, ((cell-scaled.width)//2, cell-scaled.height))
        frames.append(out)
    if len(frames)>1 and len({f.tobytes() for f in frames}) == 1:
        raise ValueError("The generated batch repeats the same pose")
    return frames


def direction_text(name):
    if name in ("idle-live-n","wound-n"):
        return "All slots face north. Show the back of the torso throughout breathing, gestures and transitions."
    if name in DIRECTIONS:
        return ("Face and travel " + name.upper() +
                ". Slots 0–7 are successive walking strides, 8–15 the crouched cycle, "
                "16 standing idle, 20 crouched idle. Anatomical left and right follow the character.")
    return ""


def generate(job, reference, continuity, name, indices, cell, work, error):
    cols = min(4, len(indices))
    rows = math.ceil(len(indices)/cols)
    motion = job["manifest"]["motion"]
    clips = {k:v["frames"] for k,v in motion["combat"]["clips"].items()
             if motion["combat"]["sheets"][v["sheet"]] == name+".webp"}
    art = {k:job.get(k) for k in ("task","presentation","variation","grip","anatomy","poseMap","brief","transparency")}
    prompt = (f"Use the built-in image generation tool to render ONE transparent sprite board for {name}. "
              f"Board: {cols} equal columns by {rows} equal rows of square cells. Draw the following final "
              f"sheet slots, in this order, left to right: {indices}. Leave trailing unused cells clear. "
              "Fill each occupied cell with one whole character, centered at the same scale with footroom. "
              "No dividers, letters, stage, shadows on the ground or labels. The first attached image defines "
              "identity. Any other attached image is already generated art of this same character for scale, "
              "palette and continuity. Preserve scale and facing across batches. " + direction_text(name) +
              f"\nCondition rows: {job['conditionRows'].get(name+'.webp',{})}. Combat clips: {clips}. "
              f"Final cell size: {cell}px. Art specification follows as data:\n{json.dumps(art,ensure_ascii=False)}"
              "\nThe outer program assembles WebPs and the archive. Return the actual absolute file path "
              "to the newly generated PNG in the final response as a single line. Use the generated file "
              "directly. Do not create code, unrelated sheets, or a ZIP.")
    if error:
        prompt += "\nCorrect this problem in the previous attempt: " + error
    with tempfile.TemporaryDirectory(dir=work) as tmp:
        result = Path(tmp)/"result.txt"
        args = [shutil.which("codex"), "exec", "--json", "--skip-git-repo-check", "--ephemeral", "-s", "read-only",
                "-C", tmp, "-o", str(result), "-i", str(reference)]
        if continuity is not None:
            args.extend(["-i", str(continuity)])
        output = run_board(args+["-"], prompt, name, indices)
        line = result.read_text(encoding="utf-8").strip().strip('"\x60') if result.exists() else ""
        generated = Path(os.environ.get("CODEX_HOME", Path.home()/".codex"))/"generated_images"
        path = Path(line) if len(line)<1024 and "\n" not in line else Path()
        events = []
        for record in output.splitlines():
            try:
                event = json.loads(record)
                if isinstance(event,dict): events.append(event)
            except ValueError:
                pass
        thread = next((e.get("thread_id") for e in events if e.get("type")=="thread.started"),None)
        folder = generated
        if isinstance(thread,str) and re.fullmatch("[0-9a-fA-F-]{36}",thread):
            folder = generated/thread
        if not path.is_absolute() or not path.resolve().is_relative_to(folder.resolve()) or not path.is_file():
            candidates = list(folder.glob("*.png")) if folder!=generated else []
            if not candidates:
                raise ValueError("Codex returned no locally accessible generated PNG")
            path = max(candidates,key=lambda p:p.stat().st_mtime_ns)
        with Image.open(path) as image:
            return split_board(image.convert("RGBA"), cols, rows, len(indices), cell, job["style"]=="pixel")


def build(job, reference, work, archive, render=generate):
    motion = job["manifest"]["motion"]
    sizes = job["dimensions"]
    if set(sizes) != {name+".webp" for name in GROUPS}:
        raise ValueError("Request inventory differs from the 34-sheet contract")
    for pos,name in enumerate(GROUPS,1):
        filename = name+".webp"
        dims = sizes[filename]
        cell, indices = layout(name,motion)
        dest = work/filename
        report(f"[{pos}/{len(GROUPS)}] {filename}")
        try:
            with Image.open(dest) as im:
                validate(im.convert("RGBA"),dims,cell,indices)
            continue
        except (OSError,ValueError):
            pass
        atlas = Image.new("RGBA",tuple(dims))
        if name in SINGLES:
            parent, index = SINGLES[name]
            with Image.open(work/(parent+".webp")) as im:
                atlas = tile(im.convert("RGBA"), layout(parent,motion)[0],index).resize(tuple(dims),Image.Resampling.NEAREST if job["style"]=="pixel" else Image.Resampling.LANCZOS)
        else:
            # Keep gait cycles together and each idle gesture on its own board.
            limit = 8 if name in DIRECTIONS or name.startswith("wound-") else 16
            rear = name in ("ne","n","nw","idle-live-n","wound-n")
            fallback = work/("n-guide.png" if rear else "s-guide.png")
            guide = work/(name+"-guide.png")
            for offset in range(0,len(indices),limit):
                slots = indices[offset:offset+limit]
                cache = work/f"{name}-{offset}.png"
                packed = None
                try:
                    with Image.open(cache) as im:
                        candidate = im.convert("RGBA")
                    validate(candidate,[cell*len(slots),cell],cell,range(len(slots)))
                    packed = candidate
                except (ValueError,OSError):
                    pass
                if packed is None:
                    error = ""
                    for attempt in range(2):
                        try:
                            prior = guide if guide.exists() else fallback
                            frames = render(job,reference,prior if prior.exists() else None,name,slots,cell,work,error)
                            packed = Image.new("RGBA",(cell*len(slots),cell))
                            for j,frame in enumerate(frames):
                                packed.paste(frame,(j*cell,0))
                            validate(packed,list(packed.size),cell,range(len(slots)))
                            atomic_image(packed,cache,"PNG")
                            break
                        except ValueError as exc:
                            report(f"Revisión de {filename}, cuadros {slots}: {exc}")
                            if attempt: raise
                            error = str(exc)
                for j,index in enumerate(slots):
                    cols = atlas.width//cell
                    atlas.paste(tile(packed,cell,j),(index%cols*cell,index//cols*cell))
                if offset==0 or (name in DIRECTIONS and 16 in slots):
                    atomic_image(tile(packed,cell,slots.index(16) if name in DIRECTIONS and 16 in slots else 0),guide,"PNG")
        validate(atlas,dims,cell,indices)
        atomic_image(atlas,dest,"WEBP")
        report(f"Guardado: {filename}")
    folder = "assets/"+job["manifest"]["id"]+"/"
    tmp = archive.with_suffix(".tmp")
    with zipfile.ZipFile(tmp,"w") as z:
        for name in sizes:
            z.write(work/name,folder+name)
        z.writestr(folder+"sprite-manifest.json",json.dumps(job["manifest"],ensure_ascii=False))
    with zipfile.ZipFile(tmp) as z:
        required = {folder+name for name in [*sizes,"sprite-manifest.json"]}
        if set(z.namelist())!=required or len(z.namelist())!=len(required) or z.testzip() is not None:
            raise ValueError("Archive inventory or CRC mismatch")
        if json.loads(z.read(folder+"sprite-manifest.json"))!=job["manifest"]:
            raise ValueError("Manifest mismatch")
        for name,dims in sizes.items():
            with Image.open(io.BytesIO(z.read(folder+name))) as im:
                if im.format!="WEBP": raise ValueError("Invalid WebP: "+name)
                validate(im.convert("RGBA"),dims,*layout(name[:-5],motion))
    os.replace(tmp,archive)


def main():
    report("Comprobando la ficha, la referencia y la sesión de Codex...")
    raw = (ROOT/"request.json").read_bytes()
    job = json.loads(raw.decode("utf-8-sig"))
    ident = job["manifest"]["id"]
    if not re.fullmatch("[a-z0-9_]{1,80}",ident) or job.get("module")!="0.8.1":
        raise ValueError("Expected a Sprite Studio 0.8.1 full package request")
    reference, = [p for p in ROOT.glob("reference.*") if p.suffix.lower() in {".png",".jpg",".jpeg",".webp"}]
    fingerprint = hashlib.sha256(raw+reference.read_bytes()).hexdigest()[:16]
    work = ROOT/"progress"/fingerprint
    work.mkdir(parents=True,exist_ok=True)
    exe = shutil.which("codex")
    if not exe: raise RuntimeError("Codex CLI was not found on PATH.")
    auth = subprocess.run([exe,"login","status"],capture_output=True,text=True,errors="replace")
    if auth.returncode or "chatgpt" not in (auth.stdout+auth.stderr).lower():
        raise RuntimeError("Sign in to Codex with your ChatGPT account and run again.")
    # The OS releases the lock after termination, including an interrupted generation.
    with (ROOT/"progress"/"running.lock").open("a+b") as lock:
        lock.seek(0)
        if os.name=="nt":
            import msvcrt
            try:
                msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
            except OSError as exc:
                if exc.errno != 13:
                    raise
                count = sum((work/(name+".webp")).is_file() for name in GROUPS)
                report(f"Producción en curso. {count}/34 hojas guardadas para esta ficha. "
                       f"La primera ventana sigue trabajando. Archivos: {work}")
                return
        else:
            import fcntl
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        archive = ROOT/(ident+"-foundry-package.zip")
        build(job,reference,work,archive)
        report(f"34/34 WebP + sprite-manifest.json: {archive}")


if __name__=="__main__":
    try:
        main()
    except (KeyboardInterrupt,Exception) as exc:
        report("Producción detenida. El avance se conserva. Motivo: "+(str(exc) or "Interrupción"))
        sys.exit(1)

