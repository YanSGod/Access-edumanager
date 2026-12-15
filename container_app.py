from app import app
from database import DB, initialize

if not DB.exists():
    initialize(DB)
