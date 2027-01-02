"""`python -m deltadeck` (also the PyInstaller entry point): same as `uv run deltadeck`."""

# absolute: PyInstaller runs this file as a top-level script
from deltadeck.cli import main

if __name__ == "__main__":
    main()
