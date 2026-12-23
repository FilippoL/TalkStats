import os

# Lets the Firestore client build at import time without GCP credentials.
os.environ.setdefault("FIRESTORE_EMULATOR_HOST", "localhost:1")
