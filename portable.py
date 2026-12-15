"""Start a local-only demo from the extracted Windows directory."""
import webbrowser
from werkzeug.serving import make_server
from app import app
from database import DB, initialize

if __name__ == '__main__':
    if not DB.exists():
        initialize(DB)
    with make_server('127.0.0.1', 0, app, threaded=True) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print(url, flush=True)
        print('Teacher: teacher | Parent: parent | Demo password: Demo2026!')
        print('Press Ctrl+C to stop.')
        import sys
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        server.serve_forever()
