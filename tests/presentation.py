# This workflow now uses the main conversation composer.
# Reuse the regression check that covers owner monitoring and direct chat.
from pathlib import Path
exec((Path(__file__).parent / "direct_chat.py").read_text(encoding="utf8"))
