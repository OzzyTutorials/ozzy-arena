"""Generate independent draft resources locally. No site, accounts or LMS required."""
import argparse
from html import escape
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import tempfile
from textwrap import indent
from urllib.parse import unquote
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".local-only" / "independent"
NOTEBOOKS = ROOT / "public/linear-algebra/notebooks"
FILES = ["vectors.ipynb", "scanner.ipynb", "transformations.ipynb", "requirements.txt"]
LESSONS = json.loads((ROOT / "src/content/concepts.json").read_text(encoding="utf-8"))
REGISTER = json.loads((ROOT / "resources/register.json").read_text(encoding="utf-8"))
APPLICATIONS = False
PHASE3 = False
NOTES_MAP = {}
FORBIDDEN = re.compile(r"ozzy|vercel|localhost|127\.0\.0\.1|https?://|@\w+\.|DMNS|canvas LMS|student[ _-]?id|localStorage|sessionStorage|analytics|fetch\s*\(|XMLHttpRequest|import requests|urlopen", re.I)


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def select_applications():
    """Choose a separate, fixed local profile before reading any instructor material."""
    global OUT, FILES, LESSONS, REGISTER, APPLICATIONS
    APPLICATIONS = True
    OUT = ROOT / ".local-only" / "applications"
    FILES = ["geometry.ipynb", "networks.ipynb", "features.ipynb", "computing.ipynb", "requirements.txt"]
    REGISTER = json.loads((ROOT / "resources/applications.json").read_text(encoding="utf-8"))
    records = json.loads((ROOT / "src/content/applications.json").read_text(encoding="utf-8"))
    tasks = json.loads(Path(__file__).with_name("application_tasks.json").read_text(encoding="utf-8"))
    require(len(records)==8 and set(tasks)=={g["slug"] for g in records}, "Missing application task")
    require(all(set(task)=={"transfer","solution"} for task in tasks.values()), "Unexpected task fields")
    LESSONS = [{**g, "objective":g["title"], "extension":g["transfer"], "reason":g["solution"],
                **tasks[g["slug"]]} for g in records]


def select_phase3():
    """Choose the Phase III independent review profile."""
    global OUT, FILES, LESSONS, REGISTER, APPLICATIONS, PHASE3, NOTES_MAP
    APPLICATIONS = True
    PHASE3 = True
    OUT = ROOT / ".local-only" / "phase3"
    FILES = ["projections-qr.ipynb", "least-squares.ipynb", "eigen-dynamics.ipynb",
             "spectral-quadratic.ipynb", "svd-pseudoinverse.ipynb", "pca-reduction.ipynb",
             "requirements.txt"]
    REGISTER = json.loads((ROOT / "resources/phase3.json").read_text(encoding="utf-8"))
    records = json.loads((ROOT / "src/content/phase3-applications.json").read_text(encoding="utf-8"))
    tasks = json.loads(Path(__file__).with_name("phase3_tasks.json").read_text(encoding="utf-8"))
    require(len(records) == 8 and set(tasks) == {g["slug"] for g in records}, "Missing Phase III task")
    require(all(set(task) == {"transfer", "solution", "notes"} for task in tasks.values()), "Unexpected Phase III task fields")
    NOTES_MAP = {slug: task["notes"] for slug, task in tasks.items()}
    LESSONS = [{**g, "objective": g["title"], "extension": g["transfer"], "reason": g["solution"],
                "transfer": tasks[g["slug"]]["transfer"], "solution": tasks[g["slug"]]["solution"]}
               for g in records]


def instructor_notes_html():
    parts = ['''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Phase III Instructor Notes</title>
<style>body{margin:0 auto;padding:1.25rem;max-width:46rem;font:1.05rem/1.55 system-ui,sans-serif;color:#122940;background:white}
section{border-top:3px solid #006971;margin:2rem 0;padding-top:1rem}strong{color:#005760}</style></head><body><main>
<h1>Phase III Lecturer &amp; Verification Notes (Private Review)</h1>
<p>Keep this document private. It contains worked notes and mathematical checks for instructor review only.</p>''']
    for g in LESSONS:
        parts.append(f'<section><h2>{escape(g["topic"])}</h2>'
                     f'<p><strong>Verification note:</strong> {escape(NOTES_MAP[g["slug"]])}</p>'
                     f'<p><strong>Transfer prompt:</strong> {escape(g["transfer"])}</p>'
                     f'<p><strong>Solution:</strong> {escape(g["solution"])}</p></section>')
    return "\n".join(parts) + "</main></body></html>"


def preflight(lessons, register):
    task_file = "phase3_tasks.json" if PHASE3 else "application_tasks.json"
    ids = [g["slug"] for g in lessons] + FILES + ([task_file] if APPLICATIONS else [])
    require(len(ids) == len(set(ids)), "Duplicate resource identifier")
    require(all(r["localReview"] is True for r in register["resources"]) and
            sorted(ids) == sorted(r["id"] for r in register["resources"]),
            "Resource missing private review permission")
    require(register["ownership"] and register["allowed"] and register["authoring"], "Missing provenance")
    require(not FORBIDDEN.search(json.dumps(lessons, ensure_ascii=False)), "External reference in lessons")
    for g in lessons:
        require(re.fullmatch("[a-z-]+", g["slug"]), "Invalid identifier")
        require(len(g["options"]) == 3 and g["correct"] in range(3), "Missing answer")
        require(all(g[k] for k in ("definition", "prior", "objective", "transfer", "solution")), "Missing text")


def html_book():
    parts = ['''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Linear algebra practice</title>
<style>
body{margin:0 auto;padding:1rem;max-width:44rem;font:1.125rem/1.6 system-ui,sans-serif;color:#122940;background:white;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.2}a,summary{color:#005760}summary{font-weight:650;cursor:pointer;padding:.6rem 0}
:focus-visible{outline:3px solid #a63b00;outline-offset:3px}
section{border-top:4px solid #006971;margin:3rem 0}details{border-bottom:1px solid #bacccc}
li{margin:.55rem 0}strong{color:#005760}
@media print{nav,summary,a{display:none}section{break-before:page}body{font-size:11pt}}
</style></head><body><main id="start"><h1>Linear algebra practice</h1>
<p>Work over the real numbers. A matrix is written as a list of rows. Read the example, choose an answer to see feedback, then try the final problem on paper.</p>
<nav aria-label="Contents"><ol>''']
    for g in LESSONS:
        parts.append(f'<li><a href="#{g["slug"]}">{escape(g["topic"])}</a></li>')
    parts.append('</ol></nav>')
    for g in LESSONS:
        e = lambda k: escape(g[k])
        parts.append(f'<section id="{g["slug"]}"><h2>{e("title")}</h2><p>{e("definition")}</p>'
                     f'<h3>Worked example</h3><strong>{e("example")}</strong><ol>')
        parts.extend(f'<li>{escape(s)}</li>' for s in g["steps"])
        parts.append(f'</ol><p>{e("application")}</p><h3>Check your understanding</h3><p>{e("question")}</p>')
        for i, (label, feedback) in enumerate(g["options"]):
            verdict = "Correct." if i == g["correct"] else "Try again."
            parts.append(f'<details><summary>{escape(label)}</summary><p>{verdict} {escape(feedback)}</p></details>')
        prompt, answer = ("extension", "reason") if APPLICATIONS else ("transfer","solution")
        parts.append(f'<h3>Try a new problem</h3><p>{e(prompt)}</p><details><summary>Compare your reasoning</summary>'
                     f'<p>{e(answer)}</p></details><p><a href="#start">Return to contents</a></p></section>')
    return "\n".join(parts) + "</main></body></html>"


def quiz():
    root = ET.Element("quiz")
    for g in LESSONS:
        q = ET.SubElement(root, "question", type="multichoice")
        ET.SubElement(ET.SubElement(q, "name"), "text").text = g["topic"]
        # Include the setup so questions remain meaningful in random order.
        ET.SubElement(ET.SubElement(q, "questiontext", format="plain_text"), "text").text = (
            g["example"] + "\n\n" + g["question"] if g["slug"] in ("reconstruction", "transpose") else g["question"])
        ET.SubElement(q, "single").text = "true"
        ET.SubElement(q, "shuffleanswers").text = "1"
        ET.SubElement(q, "answernumbering").text = "abc"
        for i, (label, feedback) in enumerate(g["options"]):
            a = ET.SubElement(q, "answer", fraction="100" if i == g["correct"] else "0", format="plain_text")
            ET.SubElement(a, "text").text = label
            ET.SubElement(ET.SubElement(a, "feedback", format="plain_text"), "text").text = feedback
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def slides():
    header = Path(__file__).with_name("slides-header.html").read_text(encoding="utf-8")
    lines = ['''---
title: Linear algebra in nine experiments
lang: en
format:
  revealjs:
    theme: serif
    center: true
    controls-layout: edges
    controls-back-arrows: visible
    # Stay in slides mode across rotations, including below Reveal's 435px cutoff.
    view: slide
    scroll-view:
      activation-width: 0
      layout: full
    menu: false
    preview-links: false
    include-in-header:
      text: |
''' + indent(header.rstrip(), "        ") + '''
    width: 1280
    height: 800
    transition: none
    slide-number: true
    embed-resources: true
    controls: true
    mathjax: false
    highlight-style: none
    html-math-method: plain
---''']
    if PHASE3:
        lines[0] = lines[0].replace("Linear algebra in nine experiments", '"Linear algebra: Geometry, Spectral Theory and Data Science"')
    elif APPLICATIONS:
        lines[0] = lines[0].replace("Linear algebra in nine experiments","Linear algebra in eight applications")
    for g in LESSONS:
        lines.extend(["## " + g["title"], g["definition"], "**" + g["example"] + "**",
                      "## " + g["topic"], *["- " + s for s in g["steps"]],
                      "## " + g["question"], *[f"{i}. {label}" for i,(label,_) in enumerate(g["options"],1)],
                      "## Check your reasoning", g["options"][g["correct"]][1], g["extension"] if APPLICATIONS else g["transfer"]])
    return "\n\n".join(lines) + "\n"


def paper(key=False):
    for name, file in [("Regular","Vera.ttf"), ("Bold","VeraBd.ttf")]:
        pdfmetrics.registerFont(TTFont(name, file))
    buffer = BytesIO()
    pdf = Canvas(buffer, pagesize=A4, invariant=1, lang="en")
    pdf.setTitle("Linear algebra • " + ("Answer key" if key else "Practice workbook"))
    pdf.setAuthor("Mathematics")
    width, height = A4
    ink, teal = "#142740", "#005e60"
    for index, g in enumerate(LESSONS, 1):
        y = height - 54
        def block(text, size=11, bold=False, color=ink, gap=10):
            nonlocal y
            font = "Bold" if bold else "Regular"
            pdf.setFillColor(color)
            pdf.setFont(font, size)
            text = text.replace("∣","|").replace("ᵀ","^T")
            require(all(pdfmetrics.getFont(font).face.charToGlyph.get(ord(c)) for c in text), "Missing glyph")
            for line in simpleSplit(text, font, size, width-96):
                pdf.drawString(48,y,line)
                y -= size*1.4
            y -= gap
        pdf.setStrokeColor(teal)
        pdf.setLineWidth(2)
        pdf.line(48,y-10,width-48,y-10)
        block("LINEAR ALGEBRA    /    "+("ANSWER KEY" if key else "PRACTICE")+"    /    "+str(index).zfill(2),10,True,teal,28)
        block(g["topic"],21,True)
        block(g["definition"])
        block("Worked example",13,True,teal,4)
        block(g["example"],11,True)
        for i, step in enumerate(g["steps"],1):
            block(f"{i}.  {step}",gap=6)
        y -= 6
        block("Check your understanding",13,True,teal,5)
        block(g["question"])
        for j,(label,feedback) in enumerate(g["options"]):
            prefix = chr(65+j)+".  "
            if key and j!=g["correct"]:
                continue
            block(prefix+label,11,key,gap=5)
            if key:
                block(feedback)
        y -= 10
        block("Try a new problem",13,True,teal,4)
        block(g["transfer"])
        if key:
            block(g["solution"])
        require(y>76, "Page overflow in "+g["slug"])
        if not key:
            pdf.setLineWidth(.5)
            pdf.setStrokeColor("#93aeb5")
            while y>80:
                pdf.line(48,y,width-48,y)
                y -= 25
        pdf.setFont("Regular",9)
        pdf.setFillColor(teal)
        pdf.drawString(48,37,"Real numbers throughout. Nested brackets list matrix rows. A^T denotes transpose.")
        pdf.drawRightString(width-48,37,f"{index} / {len(LESSONS)}")
        pdf.showPage()
    pdf.save()
    return buffer.getvalue()


class LocalHTML(HTMLParser):
    def handle_starttag(self, tag, attrs):
        require(tag not in {"base","form","script","img","audio","video","iframe","link","object","embed"},tag)
        for name, value in attrs:
            if name=="href":
                require(value.startswith("#"),"Nonlocal link")
            require(not name.startswith("on") and name not in ("src","srcset"), "Active content")


def render_slides(source):
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/"slides.qmd"
        path.write_bytes(source)
        subprocess.run(["quarto","render",path.name,"--quiet"],cwd=folder,check=True,timeout=150)
        text=path.with_suffix(".html").read_text(encoding="utf-8")
    policy="""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' data:; script-src 'unsafe-inline' data:; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">"""
    return text.replace("<head>","<head>"+policy,1).encode()


class DeckCheck(HTMLParser):
    def __init__(self):
        super().__init__()
        self.slide_ids = []

    def handle_starttag(self, tag, attrs):
        if tag == "section":
            self.slide_ids.append(dict(attrs).get("id"))
        for k,v in attrs:
            if k in {"href","src","poster","data-src"} and v:
                require(v.startswith(("data:","#")), "Nonlocal presentation asset")
                if v.startswith("data:text/css"):
                    require(not re.search(r"(url\(|@import)\s*['\"]?(https?:|//)",unquote(v),re.I),"Remote slide font")


def check_slide_layout(text):
    # Check Quarto's actual initialization, not the defaults in bundled Reveal.js.
    config = text.rpartition("Reveal.initialize({")[2].partition("});")[0]
    for option in ("view: 'slide'", "scrollActivationWidth: 0", "hash: true",
                   "keyboard: true", "controls: true", "controlsBackArrows: 'visible'"):
        require(option + "," in config, "Missing slide setting: " + option)
    compact = text.partition("@media screen and (orientation: portrait)")[2].partition("</style>")[0]
    require("transform: none !important" in compact and "overflow-y: auto" in compact,
            "Compact slides must reflow and allow scrolling")
    floor = re.search(r"font-size:\s*clamp\((\d+)px,", compact)
    require(floor and int(floor[1]) >= 18, "Small slide text")


def package():
    preflight(LESSONS,REGISTER)
    files = {"study.html":html_book().encode(), "practice.pdf":paper(),
             "instructor/answers.pdf":paper(True), "instructor/questions.xml":quiz(),
             "instructor/slides.qmd":slides().encode()}
    files["instructor/slides.html"]=render_slides(files["instructor/slides.qmd"])
    if PHASE3:
        files["instructor/notes.html"] = instructor_notes_html().encode()
    for name in FILES:
        path = NOTEBOOKS/name
        require(path.resolve()==path,"Unexpected notebook path")
        files["python/"+name] = path.read_bytes()
    files["START.txt"] = ("""Linear algebra   /   Private review   /   """ + REGISTER["version"] + """

Open study.html locally for keyboard-accessible explanations and feedback.
Use Tab and Enter or Space to expand an answer. No network is required.
Use practice.pdf for written work. The instructor folder contains answers.
The instructor XML contains answers and feedback for voluntary practice.
It is an import candidate only. Check local permission and compatibility first.
Open instructor/slides.html offline. Use left and right arrows to change slides.
On short screens, scroll within a long slide or use the up and down arrows.
The Quarto source is editable. Render with quarto render slides.qmd.
The python folder holds standalone investigations. Open with JupyterLab
in a prepared Python environment. Install dependencies in advance using
the supplied requirements file. Installation can require package access.

This private review copy grants no redistribution or teaching permission.
Confirm rights, permitted formats and accessibility before any external use.
""").encode()
    if PHASE3:
        files["learner.txt"] = b"""Linear algebra: Geometry, Spectral Theory and Data Science
Open study.html offline for worked examples and self-checks.
Use practice.pdf for separate written challenges.
Open python/*.ipynb in JupyterLab after installing requirements.txt.
Covers orthogonal projections, QR stability, least squares, eigenvalues,
spectral theorem, quadratic forms, SVD compression and PCA.
Draft for private review. No distribution rights are granted.
"""
    elif APPLICATIONS:
        files["learner.txt"] = b"""Linear algebra in eight applications
Open study.html offline for worked examples and self-checks.
Use practice.pdf for separate written challenges. Matrix brackets list rows.
Open python/*.ipynb in JupyterLab. Install the requirements in advance.
Geometry pairs graphics and compression. Networks pairs flows and sensors.
Features pairs recommendations and redundancy. Computing pairs ranking and LU.
Draft for private review. No distribution rights are granted.
"""
    return files


def validate(files):
    if APPLICATIONS:
        validate_learner(learner_files(files))
    for name, data in files.items():
        if name.endswith(".pdf"):
            reader=PdfReader(BytesIO(data))
            require(len(reader.pages)==len(LESSONS), "Page count")
            for g,page in zip(LESSONS,reader.pages):
                text=page.extract_text()
                require(g["topic"] in text and not FORBIDDEN.search(text), "PDF content")
                require("/Annots" not in page, "Unexpected PDF action")
                if APPLICATIONS:
                    clean = lambda s: "".join(s.split())
                    require(clean(g["transfer"]) in clean(text), "Worksheet question missing")
                    require((clean(g["solution"]) in clean(text)) == (name=="instructor/answers.pdf"), "Worksheet key mismatch")
            continue
        text=data.decode()
        if name=="instructor/slides.html":
            # Library comments may contain attribution URLs. Check fetchable assets separately.
            deck = DeckCheck()
            deck.feed(text)
            deck.close()
            require(len(deck.slide_ids)==4*len(LESSONS)+1, "Missing slides")
            require(all(deck.slide_ids) and len(set(deck.slide_ids)) == len(deck.slide_ids),
                    "Slide locations must have unique anchors")
            check_slide_layout(text)
            require("default-src 'none'" in text and not re.search(r"\b(?:ozzy\w*|vercel|DMNS)\b", text,re.I),"Deck isolation")
            continue
        require(not FORBIDDEN.search(text), "External reference in "+name)
        if name.endswith(".ipynb"):
            cells=json.loads(text)["cells"]
            require(all(not c.get("outputs") and c.get("execution_count") is None for c in cells), "Stored outputs")
        if name.endswith(".html"):
            if name == "instructor/notes.html":
                checker=LocalHTML()
                checker.feed(text)
                checker.close()
                require("default-src 'none'" in text, "Missing CSP in notes")
                continue
            checker=LocalHTML()
            checker.feed(text)
            checker.close()
            require("default-src 'none'" in text and not re.search(r"url\s*\(|@import",text,re.I), "Unsafe styles")
            require(text.count("<details>")==4*len(LESSONS),"Missing feedback")
    questions=ET.fromstring(files["instructor/questions.xml"]).findall("question")
    require(len(questions)==len(LESSONS),"Missing questions")
    for g,q in zip(LESSONS,questions):
        answers=q.findall("answer")
        require([a.get("fraction") for a in answers]==["100" if i==g["correct"] else "0" for i in range(3)],"Key mismatch")
        require([[a.findtext("text"),a.findtext("feedback/text")] for a in answers]==g["options"],"Feedback mismatch")


def learner_files(files):
    return {name:files[name] for name in ["study.html","practice.pdf","learner.txt"]+["python/"+f for f in FILES]}


def validate_learner(files):
    require(set(files)==set(learner_files(files)), "Unexpected learner file")
    for name,data in files.items():
        if name.endswith(".pdf"):
            text=" ".join(page.extract_text() for page in PdfReader(BytesIO(data)).pages)
        else:
            text=data.decode()
        require(not re.search(r"\b(instructor|moodle|university|gradebook)\b",text,re.I), "Private reference in learner copy")
        require(all("".join(g["solution"].split()) not in "".join(text.split()) for g in LESSONS), "Instructor answer leaked")


def write_archive(name, files):
    path = OUT/name
    require(path.resolve()==path, "Unexpected archive location")
    with ZipFile(path,"w",ZIP_DEFLATED) as archive:
        for member,data in files.items():
            archive.writestr(member,data)
    with ZipFile(path) as archive:
        require(archive.namelist()==list(files) and all(archive.read(n)==v for n,v in files.items()), "Archive mismatch")


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true")
    parser.add_argument("--applications", action="store_true")
    parser.add_argument("--phase3", action="store_true")
    args=parser.parse_args()
    if args.phase3:
        select_phase3()
    elif args.applications:
        select_applications()
    files=package()
    validate(files)
    if args.test:
        if APPLICATIONS:
            clean=learner_files(files)
            for contaminated in [{**clean,"instructor/questions.xml":files["instructor/questions.xml"]},
                                 {**clean,"study.html":files["study.html"]+LESSONS[0]["solution"].encode()},
                                 {**clean,"practice.pdf":files["instructor/answers.pdf"]}]:
                try:
                    validate_learner(contaminated)
                except ValueError:
                    continue
                raise AssertionError("Expected rejection of instructor material")
        rendered = files["instructor/slides.html"].decode()
        for good, bad in [("scrollActivationWidth: 0,", "scrollActivationWidth: 435,"),
                          ("clamp(18px,", "clamp(9px,")]:
            try:
                check_slide_layout(rendered.replace(good, bad))
            except ValueError:
                continue
            raise AssertionError("Expected rejection of " + bad)
        for failure in ("unregistered","external","active"):
            try:
                if failure=="unregistered":
                    preflight(LESSONS,{**REGISTER,"resources":REGISTER["resources"][:-1]})
                elif failure=="external":
                    preflight([{**LESSONS[0],"prior":"https://example.org"}]+LESSONS[1:],REGISTER)
                else:
                    LocalHTML().feed("<script>alert(1)</script>")
            except ValueError:
                continue
            raise AssertionError("Expected rejection of "+failure)
        print("Checked local resources, rights list, PDFs, XML keys, HTML, notebooks and negative tests")
        return
    require(OUT.resolve()==OUT,"Unexpected export location")
    OUT.mkdir(parents=True,exist_ok=True)
    for path,data in files.items():
        target=OUT/path
        require(target.resolve().is_relative_to(OUT),"Unexpected output path")
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(data)
    if APPLICATIONS:
        write_archive("learner.zip",learner_files(files))
        write_archive("instructor-review.zip",files)
    else:
        write_archive("linear-algebra.zip",files)
    print("Validated and wrote",len(files),"files and review ZIP to",OUT)


if __name__=="__main__":
    run()
