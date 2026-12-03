import sys
from pathlib import Path
from pypdf import PdfReader
p=Path(sys.argv[1])
reader=PdfReader(p)
assert reader.pages, "Empty PDF"
text=" ".join(page.extract_text() or "" for page in reader.pages)
for expected in ("Academic report card","Mathematics","85.0%","Browser exam"):
    assert expected in text, f"Missing {expected}"
for page in reader.pages:
    assert float(page.mediabox.width)>0 and float(page.mediabox.height)>0
print("PDF structure and expected content verified:",p)
# Render evidence when Poppler is available; visual approval remains manual.
import shutil, subprocess
if shutil.which("pdftoppm"):
    subprocess.run(["pdftoppm","-r","144","-png",str(p),str(p.parent/"report-card-page")],check=True)
else:
    print("Install poppler-utils locally to render PDF page images, or open PDF in a viewer.")
